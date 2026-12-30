import { NextResponse } from "next/server";
import {
  getStripe,
  invalidateStripeReconciliationCache,
  retrieveStripeChargeFeeDetails,
} from "@/lib/payments/stripe";
import {
  fulfillCompletedPayment,
  recordAuthorizedBoutiquePayment,
} from "@/lib/payments/fulfillment";
import { revokePaymentEntitlements } from "@/lib/payments/revocation";
import { writeAuditLog } from "@/lib/auth";
import { getMailConfig, sendSupportEmail, type MailLocale } from "@/lib/mail";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";

async function notifyAdminStripeAlert(subject: string, lines: string[]) {
  const telegramTask = sendAdminTelegramAlert({
    title: subject,
    lines,
    ctaLabel: "Ouvrir le panel Admin",
    ctaUrl: "https://panel.apazplayer.com/admin",
  }).catch((err) => {
    console.error("[stripe webhook] admin alert telegram failed:", err);
  });

  const cfg = getMailConfig();
  if (!cfg) {
    await telegramTask;
    return;
  }

  await Promise.all([
    telegramTask,
    sendSupportEmail({
      to: cfg.user,
      subject,
      badge: "ALERTE STRIPE",
      headline: subject,
      includeSignature: true,
      ctaLabel: "Ouvrir le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      text: lines.join("\n"),
    }).catch((err) => {
      console.error("[stripe webhook] admin alert email failed:", err);
    }),
  ]);
}

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!sig || !webhookSecret) {
    return NextResponse.json(
      { error: "Signature ou secret webhook Stripe manquant." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature Stripe invalide: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      const paymentId = session.metadata?.payment_id;
      const isPaid =
        session.payment_status === "paid" ||
        event.type === "checkout.session.async_payment_succeeded";

      if (paymentId) {
        const piId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || null;
        let requiresCapture = session.metadata?.manual_capture === "true";
        if (piId && requiresCapture) {
          try {
            const pi = await getStripe().paymentIntents.retrieve(piId);
            requiresCapture = pi.status === "requires_capture";
          } catch {
            // keep metadata hint
          }
        }

        if (requiresCapture && piId) {
          await recordAuthorizedBoutiquePayment({
            paymentId,
            paymentIntentId: piId,
            customerEmail: session.customer_details?.email || session.customer_email,
            customerName: session.customer_details?.name?.trim() || null,
          });
        } else if (isPaid) {
          await fulfillCompletedPayment({
            paymentId,
            providerEventId: event.id,
            customerEmail: session.customer_details?.email || session.customer_email,
            customerName: session.customer_details?.name?.trim() || null,
          });
        }
      } else if (session.metadata?.vip_order === "true" && isPaid) {
        // Idempotence stricte : évite de dupliquer les messages ticket, logs et emails lors des retries Stripe
        if (isSupabaseConfigured()) {
          const admin = createSupabaseAdmin();
          const { error: dedupErr } = await admin
            .from("processed_webhook_events")
            .insert({
              provider: "stripe_vip",
              event_id: session.id,
              metadata: {
                stripe_event_id: event.id,
                tracking_code: session.metadata.tracking_code || "VIP",
              },
            });
          if (dedupErr) {
            if (dedupErr.code === "23505") {
              return NextResponse.json({ received: true, duplicate: true });
            }
            // Fallback si la table n'est pas encore migrée : vérifier audit_logs
            if (dedupErr.code === "42P01" || /processed_webhook_events/i.test(dedupErr.message || "")) {
              const { data: existingLog } = await admin
                .from("audit_logs")
                .select("id")
                .eq("action", "vip.stripe_paid")
                .contains("metadata", { stripe_session_id: session.id })
                .limit(1)
                .maybeSingle();
              if (existingLog) {
                return NextResponse.json({ received: true, duplicate: true });
              }
            } else {
              throw dedupErr;
            }
          }
        }

        const trackingCode = session.metadata.tracking_code || "VIP";
        const mac = session.metadata.mac_address || "—";
        const panelBouquet = session.metadata.panel_bouquet || session.metadata.bouquet_id || "—";
        const bouquetName = session.metadata.bouquet_name || panelBouquet;
        const planLabel = session.metadata.plan_label || session.metadata.plan_id || "Abonnement";
        const includeAdult = session.metadata.include_adult === "true";
        const rawLang = session.metadata.lang || "fr";
        const locale: MailLocale =
          rawLang === "en" || rawLang === "es" || rawLang === "pt" || rawLang === "ar" || rawLang === "ja" || rawLang === "zh" || rawLang === "ru" || rawLang === "de" || rawLang === "it" || rawLang === "nl"
            ? rawLang
            : "fr";
        const clientEmail = session.customer_details?.email || session.customer_email || "";
        const amountEur = (((session.amount_total || 0) / 100).toFixed(2)).replace(".", ",") + " €";

        if (isSupabaseConfigured()) {
          try {
            const admin = createSupabaseAdmin();
            const { data: ticket } = await admin
              .from("support_tickets")
              .select("id")
              .eq("ticket_code", trackingCode)
              .maybeSingle();
            if (ticket?.id) {
              await admin.from("support_messages").insert({
                ticket_id: ticket.id,
                sender: "user",
                body: `✅ PAIEMENT STRIPE CONFIRMÉ (${amountEur})\nActivation prioritaire requise sur MAC ${mac} — Bouquet "${panelBouquet}" (${planLabel}${includeAdult ? " + Option Adulte +18" : ""}).`,
              });
              await admin
                .from("support_tickets")
                .update({ unread_by_admin: true, status: "open", updated_at: new Date().toISOString() })
                .eq("id", ticket.id);
            }
          } catch (err) {
            console.error("[stripe webhook] vip ticket update failed:", err);
          }
        }

        await writeAuditLog({
          actorRole: "payment_webhook",
          action: "vip.stripe_paid",
          targetType: "mac",
          targetId: mac,
          metadata: {
            stripe_session_id: session.id,
            stripe_event_id: event.id,
            tracking_code: trackingCode,
            panel_bouquet: panelBouquet,
            plan_label: planLabel,
            include_adult: includeAdult,
            amount_total: session.amount_total,
            email: clientEmail,
          },
        });

        await notifyAdminStripeAlert(
          `✅ PAIEMENT VIP CONFIRMÉ (${amountEur}) — ${panelBouquet}${includeAdult ? " +18" : ""} · ${mac}`,
          [
            "Un client vient de régler son abonnement VIP par Stripe :",
            "",
            `Suivi : ${trackingCode}`,
            `Montant payé : ${amountEur}`,
            `Formule : ${planLabel}`,
            `Bouquet à activer (billing.cms-8k.com) : ${panelBouquet}`,
            `Option Adulte (+18) : ${includeAdult ? "OUI" : "NON"}`,
            `Adresse MAC : ${mac}`,
            `E-mail client : ${clientEmail || "Non renseigné"}`,
            "",
            "Activez la ligne sur votre panel revendeur et injectez-la sur la MAC du client.",
          ]
        );

        const cfg = getMailConfig();
        if (cfg && clientEmail) {
          const clientConfirm: Record<MailLocale, { subject: string; badge: string; headline: string; text: string }> = {
            fr: {
              subject: `Paiement confirmé (${amountEur}) — Activation de votre bouquet en cours`,
              badge: "PAIEMENT CONFIRMÉ",
              headline: "Merci ! Votre abonnement est en cours d'activation",
              text: `Bonjour,\n\nVotre paiement de ${amountEur} a bien été confirmé.\n\nSuivi : ${trackingCode}\nFormule : ${planLabel}\nBouquet : ${bouquetName}\nAdresse MAC : ${mac}\n\nVotre bouquet est en cours d'activation prioritaire sur votre adresse MAC. Vous pourrez redémarrer ApazPlayer d'ici quelques instants.`,
            },
            en: {
              subject: `Payment confirmed (${amountEur}) — Your bouquet is being activated`,
              badge: "PAYMENT CONFIRMED",
              headline: "Thank you! Your subscription is being activated",
              text: `Hello,\n\nYour payment of ${amountEur} has been confirmed.\n\nTracking: ${trackingCode}\nPlan: ${planLabel}\nBouquet: ${bouquetName}\nMAC Address: ${mac}\n\nYour bouquet is being activated with priority on your MAC address. Simply restart ApazPlayer shortly.`,
            },
            es: {
              subject: `Pago confirmado (${amountEur}) — Activación en curso`,
              badge: "PAGO CONFIRMADO",
              headline: "¡Gracias! Tu suscripción se está activando",
              text: `Hola,\n\nTu pago de ${amountEur} ha sido confirmado.\n\nSeguimiento: ${trackingCode}\nPlan: ${planLabel}\nPaquete: ${bouquetName}\nDirección MAC: ${mac}\n\nEstamos activando tu paquete en tu dirección MAC con prioridad.`,
            },
            pt: {
              subject: `Pagamento confirmado (${amountEur}) — Ativação em andamento`,
              badge: "PAGAMENTO CONFIRMADO",
              headline: "Obrigado! Sua assinatura está sendo ativada",
              text: `Olá,\n\nSeu pagamento de ${amountEur} foi confirmado.\n\nCódigo: ${trackingCode}\nPlano: ${planLabel}\nPacote: ${bouquetName}\nEndereço MAC: ${mac}\n\nSeu pacote está sendo ativado com prioridade no seu endereço MAC.`,
            },
            ar: {
              subject: `تم تأكيد الدفع (${amountEur}) — جاري تفعيل باقتك`,
              badge: "تم تأكيد الدفع",
              headline: "شكراً لك! جاري تفعيل اشتراكك الآن",
              text: `مرحباً،\n\nتم تأكيد دفعتك بقيمة ${amountEur}.\n\nرمز المتابعة: ${trackingCode}\nالباقة: ${bouquetName} (${planLabel})\nعنوان MAC: ${mac}\n\nجاري تفعيل الباقة بأولوية على عنوان MAC الخاص بك.`,
            },
            ja: {
              subject: `お支払い確認済み (${amountEur}) — パッケージを有効化中`,
              badge: "お支払い確認済み",
              headline: "ありがとうございます！サブスクリプションを有効化中です",
              text: `こんにちは。\n\n${amountEur} のお支払いが確認されました。\n\n追跡コード：${trackingCode}\nプラン：${planLabel}\nパッケージ：${bouquetName}\nMACアドレス：${mac}\n\nお客様のMACアドレスに対して優先的に有効化を進めています。まもなくApazPlayerを再起動してご利用いただけます。`,
            },
            zh: {
              subject: `支付已确认 (${amountEur}) — 正在激活您的套餐`,
              badge: "支付已确认",
              headline: "感谢支持！您的订阅正在激活中",
              text: `您好，\n\n您的 ${amountEur} 付款已确认。\n\n跟踪号：${trackingCode}\n方案：${planLabel}\n套餐：${bouquetName}\nMAC 地址：${mac}\n\n我们正在优先为您的 MAC 地址激活套餐，稍后重启 ApazPlayer 即可观看。`,
            },
            ru: {
              subject: `Оплата подтверждена (${amountEur}) — активация пакета`,
              badge: "ОПЛАТА ПОДТВЕРЖДЕНА",
              headline: "Спасибо! Ваша подписка активируется",
              text: `Здравствуйте!\n\nВаш платёж на сумму ${amountEur} подтверждён.\n\nКод отслеживания: ${trackingCode}\nТариф: ${planLabel}\nПакет: ${bouquetName}\nMAC-адрес: ${mac}\n\nПакет активируется в приоритетном порядке на ваш MAC-адрес. Скоро вы сможете перезапустить ApazPlayer.`,
            },
            de: {
              subject: `Zahlung bestätigt (${amountEur}) — Ihr Paket wird aktiviert`,
              badge: "ZAHLUNG BESTÄTIGT",
              headline: "Vielen Dank! Ihr Abonnement wird aktiviert",
              text: `Hallo,\n\nIhre Zahlung in Höhe von ${amountEur} wurde bestätigt.\n\nTracking-Code: ${trackingCode}\nTarif: ${planLabel}\nPaket: ${bouquetName}\nMAC-Adresse: ${mac}\n\nIhr Paket wird mit Priorität auf Ihrer MAC-Adresse aktiviert. Sie können ApazPlayer in Kürze neu starten.`,
            },
            it: {
              subject: `Pagamento confermato (${amountEur}) — attivazione del pacchetto in corso`,
              badge: "PAGAMENTO CONFERMATO",
              headline: "Grazie! Il tuo abbonamento è in fase di attivazione",
              text: `Ciao,\n\nil tuo pagamento di ${amountEur} è stato confermato.\n\nCodice di tracciamento: ${trackingCode}\nPiano: ${planLabel}\nPacchetto: ${bouquetName}\nIndirizzo MAC: ${mac}\n\nIl tuo pacchetto verrà attivato con priorità sul tuo indirizzo MAC. Potrai riavviare ApazPlayer a breve.`,
            },
            nl: {
              subject: `Betaling bevestigd (${amountEur}) — je pakket wordt geactiveerd`,
              badge: "BETALING BEVESTIGD",
              headline: "Bedankt! Je abonnement wordt geactiveerd",
              text: `Hallo,\n\nje betaling van ${amountEur} is bevestigd.\n\nVolgcode: ${trackingCode}\nAbonnement: ${planLabel}\nPakket: ${bouquetName}\nMAC-adres: ${mac}\n\nJe pakket wordt met voorrang geactiveerd op je MAC-adres. Je kunt ApazPlayer binnenkort opnieuw opstarten.`,
            },
            pl: {
              subject: `Płatność potwierdzona (${amountEur}) — trwa aktywacja pakietu`,
              badge: "PŁATNOŚĆ POTWIERDZONA",
              headline: "Dziękujemy! Twoja subskrypcja jest aktywowana",
              text: `Cześć,\n\nTwoja płatność w wysokości ${amountEur} została potwierdzona.\n\nKod śledzenia: ${trackingCode}\nPlan: ${planLabel}\nPakiet: ${bouquetName}\nAdres MAC: ${mac}\n\nTwój pakiet jest aktywowany priorytetowo na Twoim adresie MAC. Za chwilę możesz uruchomić ponownie ApazPlayer.`,
            },
            tr: {
              subject: `Ödeme onaylandı (${amountEur}) — paketiniz etkinleştiriliyor`,
              badge: "ÖDEME ONAYLANDI",
              headline: "Teşekkürler! Aboneliğiniz etkinleştiriliyor",
              text: `Merhaba,\n\n${amountEur} tutarındaki ödemeniz onaylandı.\n\nTakip kodu: ${trackingCode}\nPlan: ${planLabel}\nPaket: ${bouquetName}\nMAC Adresi: ${mac}\n\nPaketiniz MAC adresinizde öncelikli olarak etkinleştiriliyor. Kısa süre içinde ApazPlayer'ı yeniden başlatabilirsiniz.`,
            },
          };
          const cc = clientConfirm[locale];
          await sendSupportEmail({
            to: clientEmail,
            replyTo: cfg.user,
            subject: cc.subject,
            badge: cc.badge,
            headline: cc.headline,
            includeSignature: true,
            text: cc.text,
            lang: locale,
          }).catch((err) => console.error("[stripe webhook] vip client email failed:", err));
        }
      }
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object;
      const paymentId = session.metadata?.payment_id;
      if (paymentId && isSupabaseConfigured()) {
        const admin = createSupabaseAdmin();
        const { data: existing } = await admin
          .from("payments")
          .select("id, status, device_id, customer_email, metadata")
          .eq("id", paymentId)
          .maybeSingle();

        if (existing && existing.status === "pending") {
          const prevMeta =
            existing.metadata && typeof existing.metadata === "object"
              ? (existing.metadata as Record<string, unknown>)
              : {};
          const capturedEmail =
            existing.customer_email ||
            session.customer_details?.email ||
            session.customer_email ||
            null;

          await admin
            .from("payments")
            .update({
              status: "failed",
              customer_email: capturedEmail,
              metadata: {
                ...prevMeta,
                expire_reason: "checkout_session_expired",
                expired_at: new Date().toISOString(),
                stripe_session_id: session.id,
              },
            })
            .eq("id", existing.id)
            .eq("status", "pending");

          await writeAuditLog({
            actorRole: "payment_webhook",
            action: "payment.stripe.expired",
            targetType: "payment",
            targetId: existing.id,
            metadata: {
              stripe_session_id: session.id,
              stripe_event_id: event.id,
              mac_address: session.metadata?.mac_address || null,
              email: capturedEmail,
            },
          });

          // Relance douce unique si un e-mail est connu et qu'aucun paiement réussi n'existe pour cet appareil
          const alreadySentRecovery = Boolean(prevMeta.recovery_email_sent_at);
          const cfg = getMailConfig();
          const deviceId = existing.device_id || session.metadata?.device_id || null;
          if (capturedEmail && !alreadySentRecovery && cfg && deviceId) {
            const { data: paidCheck } = await admin
              .from("payments")
              .select("id")
              .eq("device_id", deviceId)
              .eq("status", "completed")
              .limit(1);
            const hasCompleted = Boolean(paidCheck && paidCheck.length > 0);
            if (!hasCompleted) {
              const rawLang = String(prevMeta.lang || session.metadata?.lang || "en");
              const locale: MailLocale =
                rawLang === "fr" ||
                rawLang === "en" ||
                rawLang === "es" ||
                rawLang === "pt" ||
                rawLang === "ar" ||
                rawLang === "ja" ||
                rawLang === "zh" ||
                rawLang === "ru" ||
                rawLang === "de" ||
                rawLang === "it" ||
                rawLang === "nl" ||
                rawLang === "pl" ||
                rawLang === "tr"
                  ? rawLang
                  : "en";
              const mac = session.metadata?.mac_address || "";
              const recoveryCopy: Record<
                MailLocale,
                { subject: string; badge: string; headline: string; cta: string; text: string }
              > = {
                fr: {
                  subject: "Votre session de paiement ApazPlayer a expiré",
                  badge: "PANIER EN ATTENTE",
                  headline: "Besoin d'un coup de main pour finaliser ?",
                  cta: "Reprendre mon activation",
                  text: `Bonjour,\n\nVotre session de paiement ApazPlayer${mac ? ` (${mac})` : ""} a expiré avant la confirmation finale. Aucun montant n'a été débité.\n\nSi vous avez rencontré un souci (3D Secure, carte, autre moyen de paiement), vous pouvez reprendre en 1 clic depuis votre portail.`,
                },
                en: {
                  subject: "Your ApazPlayer checkout session expired",
                  badge: "CHECKOUT PENDING",
                  headline: "Need a hand completing your activation?",
                  cta: "Resume activation",
                  text: `Hello,\n\nYour ApazPlayer checkout session${mac ? ` (${mac})` : ""} expired before completion. You have not been charged.\n\nIf you ran into an issue (3D Secure, card check, or payment method), you can resume anytime from your portal.`,
                },
                es: {
                  subject: "Tu sesión de pago de ApazPlayer ha expirado",
                  badge: "PAGO PENDIENTE",
                  headline: "¿Necesitas ayuda para finalizar?",
                  cta: "Reanudar activación",
                  text: `Hola,\n\nTu sesión de pago de ApazPlayer${mac ? ` (${mac})` : ""} expiró antes de completarse. No se ha realizado ningún cargo.\n\nSi hubo algún problema (3D Secure, tarjeta u otro método), puedes retomarlo desde tu portal.`,
                },
                pt: {
                  subject: "Sua sessão de pagamento ApazPlayer expirou",
                  badge: "PAGAMENTO PENDENTE",
                  headline: "Precisa de ajuda para concluir?",
                  cta: "Retomar ativação",
                  text: `Olá,\n\nSua sessão de pagamento ApazPlayer${mac ? ` (${mac})` : ""} expirou antes da conclusão. Nenhum valor foi cobrado.\n\nVocê pode retomar a ativação quando quiser pelo seu portal.`,
                },
                ar: {
                  subject: "انتهت صلاحية جلسة الدفع في ApazPlayer",
                  badge: "الدفع قيد الانتظار",
                  headline: "هل تحتاج مساعدة لإتمام التفعيل؟",
                  cta: "متابعة التفعيل",
                  text: `مرحباً،\n\nانتهت صلاحية جلسة الدفع في ApazPlayer${mac ? ` (${mac})` : ""} قبل الإتمام. لم يتم خصم أي مبلغ.\n\nيمكنك المتابعة في أي وقت من بوابتك.`,
                },
                ja: {
                  subject: "ApazPlayer のお支払いセッションが期限切れになりました",
                  badge: "お支払い未完了",
                  headline: "お手続きでお困りですか？",
                  cta: "有効化を再開する",
                  text: `こんにちは。\n\nApazPlayer${mac ? ` (${mac})` : ""} のお支払いセッションが完了前に期限切れとなりました。請求は発生していません。\n\nポータルからいつでも再開できます。`,
                },
                zh: {
                  subject: "您的 ApazPlayer 付款会话已过期",
                  badge: "待完成支付",
                  headline: "需要协助完成激活吗？",
                  cta: "继续激活",
                  text: `您好，\n\n您的 ApazPlayer${mac ? ` (${mac})` : ""} 付款会话在完成前已过期，未产生任何扣款。\n\n您可以随时返回门户继续完成支付。`,
                },
                ru: {
                  subject: "Срок действия платёжной сессии ApazPlayer истёк",
                  badge: "ОПЛАТА НЕ ЗАВЕРШЕНА",
                  headline: "Нужна помощь с завершением?",
                  cta: "Продолжить активацию",
                  text: `Здравствуйте!\n\nВаша платёжная сессия ApazPlayer${mac ? ` (${mac})` : ""} истекла до подтверждения. Списания не было.\n\nВы можете продолжить в любое время на портале.`,
                },
                de: {
                  subject: "Deine ApazPlayer-Zahlungssitzung ist abgelaufen",
                  badge: "ZAHLUNG OFFEN",
                  headline: "Brauchst du Hilfe beim Abschluss?",
                  cta: "Aktivierung fortsetzen",
                  text: `Hallo,\n\ndeine ApazPlayer-Zahlungssitzung${mac ? ` (${mac})` : ""} ist vor dem Abschluss abgelaufen. Es wurde nichts abgebucht.\n\nDu kannst die Aktivierung jederzeit im Portal fortsetzen.`,
                },
                it: {
                  subject: "La tua sessione di pagamento ApazPlayer è scaduta",
                  badge: "PAGAMENTO IN SOSPESO",
                  headline: "Hai bisogno di aiuto per completare?",
                  cta: "Riprendi l'attivazione",
                  text: `Ciao,\n\nla tua sessione di pagamento ApazPlayer${mac ? ` (${mac})` : ""} è scaduta prima del completamento. Non è stato addebitato alcun importo.\n\nPuoi riprendere in qualsiasi momento dal tuo portale.`,
                },
                nl: {
                  subject: "Je ApazPlayer-betaalsessie is verlopen",
                  badge: "BETALING OPENSTAAND",
                  headline: "Hulp nodig om af te ronden?",
                  cta: "Activatie hervatten",
                  text: `Hallo,\n\nje ApazPlayer-betaalsessie${mac ? ` (${mac})` : ""} is verlopen voordat deze was afgerond. Er is niets afgeschreven.\n\nJe kunt op elk moment verdergaan via je portaal.`,
                },
                pl: {
                  subject: "Twoja sesja płatności ApazPlayer wygasła",
                  badge: "OCZEKUJĄCA PŁATNOŚĆ",
                  headline: "Potrzebujesz pomocy, aby dokończyć?",
                  cta: "Wznów aktywację",
                  text: `Cześć,\n\nTwoja sesja płatności ApazPlayer${mac ? ` (${mac})` : ""} wygasła przed zakończeniem. Żadna kwota nie została pobrana.\n\nMożesz wznowić aktywację w dowolnym momencie w swoim portalu.`,
                },
                tr: {
                  subject: "ApazPlayer ödeme oturumunuzun süresi doldu",
                  badge: "BEKLEYEN ÖDEME",
                  headline: "Tamamlamak için yardıma mı ihtiyacınız var?",
                  cta: "Etkinleştirmeye devam et",
                  text: `Merhaba,\n\nApazPlayer ödeme oturumunuz${mac ? ` (${mac})` : ""} tamamlanmadan sona erdi. Herhangi bir ücret alınmadı.\n\nPortalınızdan istediğiniz zaman devam edebilirsiniz.`,
                },
              };
              const rc = recoveryCopy[locale];
              const sent = await sendSupportEmail({
                to: capturedEmail,
                replyTo: cfg.user,
                subject: rc.subject,
                badge: rc.badge,
                headline: rc.headline,
                includeSignature: true,
                ctaLabel: rc.cta,
                ctaUrl: "https://panel.apazplayer.com/portal",
                text: rc.text,
                lang: locale,
              }).catch((mailErr) => {
                console.error("[stripe webhook] recovery email failed:", mailErr);
                return null;
              });
              if (sent) {
                await admin
                  .from("payments")
                  .update({
                    metadata: {
                      ...prevMeta,
                      expire_reason: "checkout_session_expired",
                      expired_at: new Date().toISOString(),
                      stripe_session_id: session.id,
                      recovery_email_sent_at: new Date().toISOString(),
                    },
                  })
                  .eq("id", existing.id);
              }
            }
          }
        }
      }
    } else if (event.type === "payment_intent.payment_failed") {
      const pi = event.data.object;
      const errInfo = pi.last_payment_error;
      const errorCode = errInfo?.code || null;
      const declineCode = errInfo?.decline_code || null;
      const errorMessage = errInfo?.message || null;
      const customerEmail =
        errInfo?.payment_method?.billing_details?.email || pi.receipt_email || null;

      let matchedPaymentId = pi.metadata?.payment_id || null;
      let macAddress = pi.metadata?.mac_address || null;

      if (isSupabaseConfigured()) {
        const admin = createSupabaseAdmin();
        if (!matchedPaymentId) {
          try {
            const sessions = await getStripe().checkout.sessions.list({
              payment_intent: pi.id,
              limit: 1,
            });
            const s = sessions.data[0];
            if (s) {
              matchedPaymentId = s.metadata?.payment_id || null;
              macAddress = macAddress || s.metadata?.mac_address || null;
            }
          } catch (lookupErr) {
            console.error("[stripe webhook] payment_failed session lookup error:", lookupErr);
          }
        }

        if (matchedPaymentId) {
          const { data: existing } = await admin
            .from("payments")
            .select("id, customer_email, metadata")
            .eq("id", matchedPaymentId)
            .maybeSingle();

          if (existing) {
            const prevMeta =
              existing.metadata && typeof existing.metadata === "object"
                ? (existing.metadata as Record<string, unknown>)
                : {};
            await admin
              .from("payments")
              .update({
                customer_email: existing.customer_email || customerEmail,
                metadata: {
                  ...prevMeta,
                  stripe_payment_intent_id: pi.id,
                  last_payment_error_code: errorCode,
                  last_payment_decline_code: declineCode,
                  last_payment_error_message: errorMessage,
                  last_payment_failed_at: new Date().toISOString(),
                },
              })
              .eq("id", existing.id);
          }
        }
      }

      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.payment_failed",
        targetType: "payment",
        targetId: matchedPaymentId || pi.id,
        metadata: {
          payment_intent_id: pi.id,
          stripe_event_id: event.id,
          mac_address: macAddress,
          email: customerEmail,
          error_code: errorCode,
          decline_code: declineCode,
          error_message: errorMessage,
          amount: pi.amount,
          currency: pi.currency,
        },
      });

      const failedAmount = ((pi.amount || 0) / 100).toFixed(2).replace(".", ",");
      const failedCurrency = (pi.currency || "eur").toUpperCase();
      await sendAdminTelegramAlert({
        title: `⚠️ Échec paiement Stripe (${failedAmount} ${failedCurrency})${macAddress ? ` · ${macAddress}` : ""}`,
        lines: [
          `Client : ${customerEmail || "Non renseigné"}`,
          macAddress ? `MAC : ${macAddress}` : null,
          declineCode ? `Refus : ${declineCode}` : null,
          errorCode ? `Code erreur : ${errorCode}` : null,
          errorMessage ? `Détail : ${errorMessage}` : null,
          matchedPaymentId ? `Payment ID : ${matchedPaymentId}` : `PaymentIntent : ${pi.id}`,
        ],
        ctaLabel: "Ouvrir le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
      }).catch((err) => {
        console.error("[stripe webhook] payment_failed telegram alert failed:", err);
      });
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object;
      const currency = (charge.currency || "eur").toUpperCase();
      const amount = ((charge.amount_refunded || 0) / 100).toFixed(2).replace(".", ",");
      const feeDetails = await retrieveStripeChargeFeeDetails({ chargeId: charge.id });
      const originalFeeCents = feeDetails?.feeCents ?? null;
      const isFullRefund =
        Boolean(charge.refunded) ||
        (typeof charge.amount === "number" &&
          charge.amount > 0 &&
          (charge.amount_refunded || 0) >= charge.amount);
      const refundFeeLostCents =
        isFullRefund && typeof originalFeeCents === "number" ? Math.max(0, originalFeeCents) : null;
      const feeLostEur =
        typeof refundFeeLostCents === "number" && refundFeeLostCents > 0
          ? (refundFeeLostCents / 100).toFixed(2).replace(".", ",")
          : null;
      invalidateStripeReconciliationCache();
      const piId =
        typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id || null;
      const customerEmail = charge.billing_details?.email || charge.receipt_email || null;

      let matchedPayment: {
        id: string;
        kind: string;
        status: string;
        device_id: string | null;
        metadata: Record<string, unknown> | null;
        provider_order_id: string;
      } | null = null;
      let revokedLicense = false;
      let revokeNote = "";
      let deviceMac: string | null = null;
      let previousDeviceStatus: string | null = null;
      let unusedVouchersRevoked = 0;
      let secondaryDevicesRevoked = 0;

      if (isSupabaseConfigured()) {
        const admin = createSupabaseAdmin();

        // Idempotence : éviter de retraiter deux fois le même événement refund
        const { error: dedupErr } = await admin
          .from("processed_webhook_events")
          .insert({
            provider: "stripe_refund",
            event_id: event.id,
            metadata: { charge_id: charge.id, payment_intent: piId },
          });
        if (dedupErr && dedupErr.code === "23505") {
          return NextResponse.json({ received: true, duplicate: true });
        }

        // Retrouver le paiement correspondant dans public.payments
        let paymentIdHint = charge.metadata?.payment_id || null;
        let sessionIdHint: string | null = null;

        if (!paymentIdHint && piId) {
          try {
            const sessions = await getStripe().checkout.sessions.list({
              payment_intent: piId,
              limit: 1,
            });
            const session = sessions.data[0];
            if (session) {
              sessionIdHint = session.id;
              paymentIdHint = session.metadata?.payment_id || null;
            }
          } catch (lookupErr) {
            console.error("[stripe webhook] refund session lookup failed:", lookupErr);
          }
        }

        if (paymentIdHint) {
          const { data } = await admin
            .from("payments")
            .select("id, kind, status, device_id, metadata, provider_order_id")
            .eq("id", paymentIdHint)
            .maybeSingle();
          matchedPayment = data;
        }
        if (!matchedPayment && sessionIdHint) {
          const { data } = await admin
            .from("payments")
            .select("id, kind, status, device_id, metadata, provider_order_id")
            .eq("provider", "stripe")
            .eq("provider_order_id", sessionIdHint)
            .maybeSingle();
          matchedPayment = data;
        }
        if (!matchedPayment && piId) {
          const { data } = await admin
            .from("payments")
            .select("id, kind, status, device_id, metadata, provider_order_id")
            .eq("provider", "stripe")
            .contains("metadata", { stripe_payment_intent_id: piId })
            .maybeSingle();
          matchedPayment = data;
        }

        if (matchedPayment) {
          const prevMeta =
            matchedPayment.metadata && typeof matchedPayment.metadata === "object"
              ? matchedPayment.metadata
              : {};
          const nowIso = new Date().toISOString();

          if (isFullRefund && matchedPayment.status !== "refunded") {
            await admin
              .from("payments")
              .update({
                status: "refunded",
                metadata: {
                  ...prevMeta,
                  stripe_charge_id: charge.id,
                  stripe_payment_intent_id: piId || prevMeta.stripe_payment_intent_id || null,
                  stripe_refund_event_id: event.id,
                  amount_refunded_cents: charge.amount_refunded || 0,
                  refunded_at: nowIso,
                  ...(typeof originalFeeCents === "number"
                    ? { stripe_fee_cents: originalFeeCents }
                    : {}),
                  ...(feeDetails?.netCents !== undefined
                    ? { stripe_net_cents: feeDetails.netCents }
                    : {}),
                  ...(typeof refundFeeLostCents === "number"
                    ? { stripe_refund_fee_lost_cents: refundFeeLostCents }
                    : {}),
                  ...(feeDetails?.balanceTxnId
                    ? { stripe_balance_txn_id: feeDetails.balanceTxnId }
                    : {}),
                },
              })
              .eq("id", matchedPayment.id);

            const revocation = await revokePaymentEntitlements({
              admin,
              payment: matchedPayment,
              reason: "refund",
              nowIso,
            });
            deviceMac = revocation.primaryDeviceMac;
            previousDeviceStatus = revocation.previousPrimaryStatus;
            revokedLicense = revocation.primaryLicenseRevoked;
            unusedVouchersRevoked = revocation.unusedVouchersRevoked;
            secondaryDevicesRevoked = revocation.secondaryDevicesRevoked;
            revokeNote = revocation.summaryLines.join("\n");
          } else if (!isFullRefund) {
            revokeNote = "Remboursement partiel : licence non retirée automatiquement. Vérifiez si un ajustement manuel est nécessaire.";
          } else {
            revokeNote = "Ce paiement était déjà marqué comme remboursé dans le panel.";
          }
        } else {
          revokeNote = "Paiement non retrouvé dans public.payments. Vérifiez manuellement si une licence ou des crédits doivent être ajustés.";
        }
      }

      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.refunded",
        targetType: "payment",
        targetId: matchedPayment?.id || charge.id,
        metadata: {
          charge_id: charge.id,
          payment_intent: piId,
          payment_id: matchedPayment?.id || null,
          kind: matchedPayment?.kind || null,
          device_id: matchedPayment?.device_id || null,
          mac_address: deviceMac,
          previous_device_status: previousDeviceStatus,
          license_revoked: revokedLicense,
          unused_vouchers_revoked: unusedVouchersRevoked,
          secondary_devices_revoked: secondaryDevicesRevoked,
          full_refund: isFullRefund,
          amount_refunded: charge.amount_refunded,
          currency: charge.currency,
          email: customerEmail,
        },
      });

      await notifyAdminStripeAlert(
        `${revokedLicense ? "🔄 " : ""}Remboursement Stripe (${amount} ${currency})${deviceMac ? ` · ${deviceMac}` : ""}`,
        [
          isFullRefund
            ? "Un remboursement intégral Stripe vient d'être enregistré :"
            : "Un remboursement partiel Stripe vient d'être enregistré :",
          "",
          `Charge ID : ${charge.id}`,
          ...(piId ? [`PaymentIntent : ${piId}`] : []),
          ...(matchedPayment ? [`Payment ID (panel) : ${matchedPayment.id} (${matchedPayment.kind})`] : []),
          ...(deviceMac ? [`Adresse MAC : ${deviceMac}`] : []),
          `Montant remboursé : ${amount} ${currency}`,
          ...(feeLostEur
            ? [`Frais Stripe conservés (perte nette) : -${feeLostEur} ${currency}`]
            : []),
          `E-mail : ${customerEmail || "Non renseigné"}`,
          "",
          revokeNote || "Pensez à vérifier si des crédits revendeur ou une licence doivent être ajustés manuellement.",
        ]
      );
    } else if (event.type === "charge.dispute.created") {
      const dispute = event.data.object;
      const amount = ((dispute.amount || 0) / 100).toFixed(2).replace(".", ",");
      const chargeId =
        typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id || null;
      const piId =
        typeof dispute.payment_intent === "string"
          ? dispute.payment_intent
          : dispute.payment_intent?.id || null;

      let matchedPayment: {
        id: string;
        kind: string;
        status: string;
        device_id: string | null;
        metadata: Record<string, unknown> | null;
      } | null = null;
      let revokeLines: string[] = [];

      if (isSupabaseConfigured()) {
        const admin = createSupabaseAdmin();
        if (chargeId) {
          const { data } = await admin
            .from("payments")
            .select("id, kind, status, device_id, metadata")
            .eq("provider", "stripe")
            .contains("metadata", { stripe_charge_id: chargeId })
            .maybeSingle();
          matchedPayment = data;
        }
        if (!matchedPayment && piId) {
          const { data } = await admin
            .from("payments")
            .select("id, kind, status, device_id, metadata")
            .eq("provider", "stripe")
            .contains("metadata", { stripe_payment_intent_id: piId })
            .maybeSingle();
          matchedPayment = data;
        }
        if (!matchedPayment && piId) {
          try {
            const sessions = await getStripe().checkout.sessions.list({
              payment_intent: piId,
              limit: 1,
            });
            const paymentIdHint = sessions.data[0]?.metadata?.payment_id;
            if (paymentIdHint) {
              const { data } = await admin
                .from("payments")
                .select("id, kind, status, device_id, metadata")
                .eq("id", paymentIdHint)
                .maybeSingle();
              matchedPayment = data;
            }
          } catch (lookupErr) {
            console.error("[stripe webhook] dispute session lookup failed:", lookupErr);
          }
        }

        if (matchedPayment) {
          const revocation = await revokePaymentEntitlements({
            admin,
            payment: matchedPayment,
            reason: "dispute",
          });
          revokeLines = revocation.summaryLines;
        }
      }

      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.dispute",
        targetType: "payment",
        targetId: matchedPayment?.id || dispute.id,
        metadata: {
          dispute_id: dispute.id,
          charge_id: chargeId,
          payment_intent: piId,
          payment_id: matchedPayment?.id || null,
          amount: dispute.amount,
          reason: dispute.reason,
          revocation_summary: revokeLines,
        },
      });
      await notifyAdminStripeAlert(`Litige Stripe ouvert (${amount} ${(dispute.currency || "eur").toUpperCase()})`, [
        "Un litige (chargeback) Stripe vient d'être ouvert :",
        "",
        `Dispute ID : ${dispute.id}`,
        `Motif : ${dispute.reason}`,
        `Montant : ${amount} ${(dispute.currency || "eur").toUpperCase()}`,
        ...(matchedPayment ? [`Payment ID (panel) : ${matchedPayment.id} (${matchedPayment.kind})`] : []),
        "",
        ...(revokeLines.length > 0
          ? revokeLines
          : ["Vérifiez le compte concerné dans le panel Admin."]),
      ]);
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] fulfillment error:", err);
    const errObj = err as { message?: string; code?: string; details?: string; hint?: string } | null;
    const errMsg = errObj?.message || String(err);
    const errCode = errObj?.code || null;
    const errDetails = errObj?.details || errObj?.hint || null;
    const obj = (event?.data?.object || {}) as {
      id?: string;
      metadata?: Record<string, string>;
      customer_details?: { email?: string | null };
      customer_email?: string | null;
      amount_total?: number | null;
      currency?: string | null;
    };
    const meta = obj.metadata || {};
    const customerEmail = obj.customer_details?.email || obj.customer_email || null;

    await writeAuditLog({
      actorRole: "payment_webhook",
      action: "payment.stripe.webhook_error",
      targetType: "payment",
      targetId: meta.payment_id || obj.id || event.id,
      metadata: {
        stripe_event_id: event.id,
        stripe_event_type: event.type,
        payment_id: meta.payment_id || null,
        mac_address: meta.mac_address || null,
        customer_email: customerEmail,
        error_code: errCode,
        error_message: errMsg,
        error_details: errDetails,
      },
    }).catch(() => {});

    await notifyAdminStripeAlert(
      `🚨 ERREUR WEBHOOK STRIPE (${event.type})`,
      [
        "Le traitement automatique d'un paiement Stripe a échoué (HTTP 500) :",
        "",
        `Event Stripe : ${event.id} (${event.type})`,
        ...(meta.payment_id ? [`Payment ID : ${meta.payment_id}`] : []),
        ...(meta.mac_address ? [`Adresse MAC : ${meta.mac_address}`] : []),
        ...(customerEmail ? [`E-mail client : ${customerEmail}`] : []),
        ...(typeof obj.amount_total === "number"
          ? [`Montant : ${(obj.amount_total / 100).toFixed(2).replace(".", ",")} ${(obj.currency || "eur").toUpperCase()}`]
          : []),
        "",
        `Erreur : ${errCode ? `[${errCode}] ` : ""}${errMsg}`,
        ...(errDetails ? [`Détails : ${errDetails}`] : []),
        "",
        "Vérifiez la fiche client et le tableau de bord Stripe pour confirmer l'activation.",
      ]
    ).catch((alertErr) => {
      console.error("[stripe webhook] failed to send error alert:", alertErr);
    });

    return NextResponse.json(
      { error: "Erreur traitement webhook Stripe." },
      { status: 500 }
    );
  }
}

"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, ExternalLink, X } from "lucide-react";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";
import { formatPrice } from "./StatusBadge";

const PAYPAL_MODAL_COPY: Record<
  PanelLang,
  {
    close: string;
    subtitle: string;
    step1: string;
    copy: string;
    copied: string;
    step2: (amount: string) => string;
    openBtn: (handle: string, amount: string) => string;
    step3: string;
    emailPh: string;
    notePh: string;
    submit: string;
    submitting: string;
    errGeneric: string;
    errNetwork: string;
    success: (amount: string, handle: string) => string;
  }
> = {
  fr: {
    close: "Fermer",
    subtitle:
      "Payez directement sur notre lien PayPal officiel puis confirmez ci-dessous pour activer votre accès.",
    step1: "1. Copiez votre référence (à coller dans la note PayPal)",
    copy: "Copier",
    copied: "Copié !",
    step2: (a) => `2. Effectuez le règlement de ${a} sur PayPal`,
    openBtn: (h, a) => `Ouvrir paypal.me/${h} (${a})`,
    step3: "3. Confirmez une fois le paiement envoyé",
    emailPh: "E-mail ou nom de votre compte PayPal (recommandé)",
    notePh: "ID de transaction PayPal ou remarque (optionnel)",
    submit: "J'ai effectué le paiement PayPal",
    submitting: "Envoi en cours…",
    errGeneric: "Impossible d'enregistrer votre paiement.",
    errNetwork: "Erreur réseau. Réessayez.",
    success: (a, h) =>
      `Paiement PayPal (${a}) signalé ! Notre équipe vérifie la réception sur paypal.me/${h} et active votre compte très rapidement.`,
  },
  en: {
    close: "Close",
    subtitle:
      "Pay directly via our official PayPal link, then confirm below to activate your access.",
    step1: "1. Copy your reference (paste it into the PayPal note)",
    copy: "Copy",
    copied: "Copied!",
    step2: (a) => `2. Send ${a} on PayPal`,
    openBtn: (h, a) => `Open paypal.me/${h} (${a})`,
    step3: "3. Confirm once payment is sent",
    emailPh: "Your PayPal email or account name (recommended)",
    notePh: "PayPal transaction ID or note (optional)",
    submit: "I have completed the PayPal payment",
    submitting: "Submitting…",
    errGeneric: "Unable to record your payment.",
    errNetwork: "Network error. Please try again.",
    success: (a, h) =>
      `PayPal payment (${a}) reported! Our team is verifying receipt on paypal.me/${h} and will activate your account shortly.`,
  },
  es: {
    close: "Cerrar",
    subtitle:
      "Paga directamente en nuestro enlace oficial de PayPal y confirma abajo para activar tu acceso.",
    step1: "1. Copia tu referencia (pégala en la nota de PayPal)",
    copy: "Copiar",
    copied: "¡Copiado!",
    step2: (a) => `2. Realiza el pago de ${a} en PayPal`,
    openBtn: (h, a) => `Abrir paypal.me/${h} (${a})`,
    step3: "3. Confirma una vez enviado el pago",
    emailPh: "Correo o nombre de tu cuenta PayPal (recomendado)",
    notePh: "ID de transacción PayPal o comentario (opcional)",
    submit: "Ya realicé el pago por PayPal",
    submitting: "Enviando…",
    errGeneric: "No se pudo registrar tu pago.",
    errNetwork: "Error de red. Inténtalo de nuevo.",
    success: (a, h) =>
      `¡Pago PayPal (${a}) informado! Nuestro equipo verificará la recepción en paypal.me/${h} y activará tu cuenta muy pronto.`,
  },
  pt: {
    close: "Fechar",
    subtitle:
      "Pague diretamente no nosso link oficial do PayPal e confirme abaixo para ativar seu acesso.",
    step1: "1. Copie sua referência (cole na nota do PayPal)",
    copy: "Copiar",
    copied: "Copiado!",
    step2: (a) => `2. Envie ${a} pelo PayPal`,
    openBtn: (h, a) => `Abrir paypal.me/${h} (${a})`,
    step3: "3. Confirme após enviar o pagamento",
    emailPh: "E-mail ou nome da sua conta PayPal (recomendado)",
    notePh: "ID da transação PayPal ou observação (opcional)",
    submit: "Já efetuei o pagamento via PayPal",
    submitting: "Enviando…",
    errGeneric: "Não foi possível registrar seu pagamento.",
    errNetwork: "Erro de rede. Tente novamente.",
    success: (a, h) =>
      `Pagamento PayPal (${a}) informado! Nossa equipe verificará o recebimento em paypal.me/${h} e ativará sua conta em breve.`,
  },
  ar: {
    close: "إغلاق",
    subtitle:
      "ادفع مباشرة عبر رابط PayPal الرسمي ثم أكّد أدناه لتفعيل حسابك بسرعة.",
    step1: "1. انسخ رمز المرجع (والصقه في ملاحظة PayPal)",
    copy: "نسخ",
    copied: "تم النسخ!",
    step2: (a) => `2. أرسل مبلغ ${a} عبر PayPal`,
    openBtn: (h, a) => `فتح paypal.me/${h} (${a})`,
    step3: "3. أكّد بعد إرسال الدفعة",
    emailPh: "بريدك الإلكتروني أو اسم حساب PayPal (موصى به)",
    notePh: "رقم معاملة PayPal أو ملاحظة (اختياري)",
    submit: "لقد أتممت الدفع عبر PayPal",
    submitting: "جاري الإرسال…",
    errGeneric: "تعذّر تسجيل دفعتك.",
    errNetwork: "خطأ في الشبكة. حاول مجدداً.",
    success: (a, h) =>
      `تم الإبلاغ عن دفعة PayPal (${a})! سيتحقق فريقنا من الاستلام على paypal.me/${h} ويفعّل حسابك فوراً.`,
  },
  ja: {
    close: "閉じる",
    subtitle:
      "公式PayPalリンクから直接お支払いいただき、完了後に下のフォームから通知してください。迅速に有効化します。",
    step1: "1. 参照コードをコピー（PayPalのメモ欄に貼り付けてください）",
    copy: "コピー",
    copied: "コピーしました！",
    step2: (a) => `2. PayPalで ${a} を送金`,
    openBtn: (h, a) => `paypal.me/${h} を開く (${a})`,
    step3: "3. 送金完了後に通知する",
    emailPh: "PayPalのメールアドレスまたはアカウント名（推奨）",
    notePh: "PayPal取引IDまたはメモ（任意）",
    submit: "PayPalで送金しました",
    submitting: "送信中…",
    errGeneric: "お支払いの申告を登録できませんでした。",
    errNetwork: "ネットワークエラーです。もう一度お試しください。",
    success: (a, h) =>
      `PayPalでのお支払い (${a}) を受け付けました！paypal.me/${h} での着金を確認次第、速やかに有効化いたします。`,
  },
  zh: {
    close: "关闭",
    subtitle:
      "通过我们的官方 PayPal 链接直接付款，完成后在下方确认即可快速激活您的权限。",
    step1: "1. 复制您的参考编号（粘贴至 PayPal 付款备注中）",
    copy: "复制",
    copied: "已复制！",
    step2: (a) => `2. 通过 PayPal 转账 ${a}`,
    openBtn: (h, a) => `打开 paypal.me/${h} (${a})`,
    step3: "3. 付款完成后在此确认",
    emailPh: "您的 PayPal 邮箱或账户名（推荐）",
    notePh: "PayPal 交易号或备注（可选）",
    submit: "我已完成 PayPal 付款",
    submitting: "提交中…",
    errGeneric: "无法登记您的付款信息。",
    errNetwork: "网络错误，请重试。",
    success: (a, h) =>
      `已收到您的 PayPal 付款通知 (${a})！我们的团队正在核实 paypal.me/${h} 的到账情况，并将尽快为您激活账户。`,
  },
  ru: {
    close: "Закрыть",
    subtitle:
      "Оплатите напрямую по нашей официальной ссылке PayPal, затем подтвердите ниже для быстрой активации доступа.",
    step1: "1. Скопируйте код ссылки (вставьте его в примечание PayPal)",
    copy: "Копировать",
    copied: "Скопировано!",
    step2: (a) => `2. Отправьте ${a} через PayPal`,
    openBtn: (h, a) => `Открыть paypal.me/${h} (${a})`,
    step3: "3. Подтвердите после отправки платежа",
    emailPh: "Ваш e-mail или имя аккаунта PayPal (рекомендуется)",
    notePh: "ID транзакции PayPal или примечание (необязательно)",
    submit: "Я выполнил(а) оплату через PayPal",
    submitting: "Отправка…",
    errGeneric: "Не удалось зарегистрировать ваш платёж.",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
    success: (a, h) =>
      `Платёж PayPal (${a}) отмечен! Наша команда проверит поступление на paypal.me/${h} и вскоре активирует ваш аккаунт.`,
  },
  de: {
    close: "Schließen",
    subtitle:
      "Zahle direkt über unseren offiziellen PayPal-Link und bestätige unten, um deinen Zugang zu aktivieren.",
    step1: "1. Kopiere deine Referenz (füge sie in die PayPal-Notiz ein)",
    copy: "Kopieren",
    copied: "Kopiert!",
    step2: (a) => `2. Sende ${a} auf PayPal`,
    openBtn: (h, a) => `Öffne paypal.me/${h} (${a})`,
    step3: "3. Bestätige, sobald die Zahlung gesendet wurde",
    emailPh: "Deine PayPal-E-Mail oder Kontoname (empfohlen)",
    notePh: "PayPal-Transaktions-ID oder Notiz (optional)",
    submit: "Ich habe die PayPal-Zahlung abgeschlossen",
    submitting: "Wird gesendet…",
    errGeneric: "Zahlung konnte nicht erfasst werden.",
    errNetwork: "Netzwerkfehler. Bitte versuche es erneut.",
    success: (a, h) =>
      `PayPal-Zahlung (${a}) gemeldet! Unser Team überprüft den Eingang auf paypal.me/${h} und wird dein Konto in Kürze aktivieren.`,
  },
  it: {
    close: "Chiudi",
    subtitle:
      "Paga direttamente tramite il nostro link ufficiale PayPal, poi conferma qui sotto per attivare il tuo accesso.",
    step1: "1. Copia il tuo riferimento (incollalo nella nota di PayPal)",
    copy: "Copia",
    copied: "Copiato!",
    step2: (a) => `2. Invia ${a} su PayPal`,
    openBtn: (h, a) => `Apri paypal.me/${h} (${a})`,
    step3: "3. Conferma una volta inviata la pagamento",
    emailPh: "La tua email PayPal o nome account (consigliato)",
    notePh: "ID transazione PayPal o nota (opzionale)",
    submit: "Ho completato il pagamento PayPal",
    submitting: "Invio in corso…",
    errGeneric: "Impossibile registrare il tuo pagamento.",
    errNetwork: "Errore di rete. Riprova per favore.",
    success: (a, h) =>
      `Pagamento PayPal (${a}) segnalato! Il nostro team sta verificando la ricezione su paypal.me/${h} e attiverà il tuo account a breve.`,
  },
  nl: {
    close: "Sluiten",
    subtitle:
      "Betaal direct via onze officiële PayPal-link en bevestig hieronder om je toegang te activeren.",
    step1: "1. Kopieer je referentie (plak deze in de PayPal-opmerking)",
    copy: "Kopiëren",
    copied: "Gekopieerd!",
    step2: (a) => `2. Stuur ${a} via PayPal`,
    openBtn: (h, a) => `Open paypal.me/${h} (${a})`,
    step3: "3. Bevestig zodra de betaling is verzonden",
    emailPh: "Je PayPal-e-mail of accountnaam (aanbevolen)",
    notePh: "PayPal-transactie-ID of opmerking (optioneel)",
    submit: "Ik heb de PayPal-betaling voltooid",
    submitting: "Verzenden…",
    errGeneric: "Kan je betaling niet registreren.",
    errNetwork: "Netwerkfout. Probeer het opnieuw.",
    success: (a, h) =>
      `PayPal-betaling (${a}) gerapporteerd! Ons team controleert de ontvangst op paypal.me/${h} en zal je account binnenkort activeren.`,
  },
  pl: {
    close: "Zamknij",
    subtitle:
      "Zapłać bezpośrednio przez nasz oficjalny link PayPal, a następnie potwierdź poniżej, aby aktywować dostęp.",
    step1: "1. Skopiuj swój numer referencyjny (wklej w notatce PayPal)",
    copy: "Kopiuj",
    copied: "Skopiowano!",
    step2: (a) => `2. Wyślij ${a} przez PayPal`,
    openBtn: (h, a) => `Otwórz paypal.me/${h} (${a})`,
    step3: "3. Potwierdź po wysłaniu płatności",
    emailPh: "Twój e-mail PayPal lub nazwa konta (zalecane)",
    notePh: "ID transakcji PayPal lub notatka (opcjonalne)",
    submit: "Zakończyłem płatność PayPal",
    submitting: "Wysyłanie…",
    errGeneric: "Nie udało się zapisać płatności.",
    errNetwork: "Błąd sieci. Spróbuj ponownie.",
    success: (a, h) =>
      `Płatność PayPal (${a}) zgłoszona! Nasz zespół sprawdzi wpływ na paypal.me/${h} i wkrótce aktywuje Twoje konto.`,
  },
  tr: {
    close: "Kapat",
    subtitle:
      "Resmi PayPal bağlantımız üzerinden doğrudan ödeme yapın ve erişiminizi etkinleştirmek için aşağıdan onaylayın.",
    step1: "1. Referansınızı kopyalayın (PayPal notuna yapıştırın)",
    copy: "Kopyala",
    copied: "Kopyalandı!",
    step2: (a) => `2. PayPal ile ${a} gönderin`,
    openBtn: (h, a) => `paypal.me/${h} aç (${a})`,
    step3: "3. Ödeme gönderildiğinde onaylayın",
    emailPh: "PayPal e-postanız veya hesap adınız (önerilir)",
    notePh: "PayPal işlem kimliği veya not (isteğe bağlı)",
    submit: "PayPal ödemesini tamamladım",
    submitting: "Gönderiliyor…",
    errGeneric: "Ödemeniz kaydedilemedi.",
    errNetwork: "Ağ hatası. Lütfen tekrar deneyin.",
    success: (a, h) =>
      `PayPal ödemesi (${a}) bildirildi! Ekibimiz paypal.me/${h} üzerinde ödemeyi kontrol edip hesabınızı yakında etkinleştirecektir.`,
  },
};

export interface PayPalMeSession {
  paypal_me_url: string;
  paypal_me_handle: string;
  plan_code: string;
  plan_label: string;
  amount_cents: number;
  currency: string;
  reference: string;
}

interface PayPalMeModalProps {
  session: PayPalMeSession | null;
  declareEndpoint: string;
  defaultEmail?: string;
  onClose: () => void;
  onDeclared: (message: string) => void;
}

export function PayPalMeModal({
  session,
  declareEndpoint,
  defaultEmail = "",
  onClose,
  onDeclared,
}: PayPalMeModalProps) {
  const { lang } = usePanelI18n();
  const copy = PAYPAL_MODAL_COPY[lang] || PAYPAL_MODAL_COPY.fr;
  const [copied, setCopied] = useState(false);
  const [payerEmail, setPayerEmail] = useState(defaultEmail);
  const [payerNote, setPayerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!session) return null;

  const amountLabel = formatPrice(session.amount_cents, session.currency, lang);

  async function handleCopyRef() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(declareEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_code: session.plan_code,
          payer_email: payerEmail.trim(),
          payer_note: payerNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || copy.errGeneric);
      } else {
        setPayerNote("");
        onDeclared(copy.success(amountLabel, session.paypal_me_handle));
      }
    } catch {
      setError(copy.errNetwork);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      data-no-i18n
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-card relative w-full max-w-lg rounded-3xl border border-[#40baff]/30 bg-[#071024] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 rounded-xl border border-white/10 bg-white/5 p-2 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
          aria-label={copy.close}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pe-10">
          <span
            dir="ltr"
            className="inline-flex items-center rounded-full border border-[#40baff]/35 bg-[#40baff]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#c8f4ff] [unicode-bidi:isolate]"
          >
            PayPal.Me · paypal.me/{session.paypal_me_handle}
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-white">
            {session.plan_label} — <span className="text-[#7dede5]">{amountLabel}</span>
          </h2>
          <p className="mt-1 text-xs text-[#8e9bb5]">{copy.subtitle}</p>
        </div>

        <div className="mt-5 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#040915]/80 p-4">
            <div className="text-xs font-bold text-white">{copy.step1}</div>
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/[0.06] px-3 py-2">
              <code
                dir="ltr"
                className="mac-mono truncate text-xs font-bold text-[#c8f4ff] [unicode-bidi:isolate]"
              >
                {session.reference}
              </code>
              <button
                type="button"
                onClick={handleCopyRef}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? copy.copied : copy.copy}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#040915]/80 p-4">
            <div className="text-xs font-bold text-white">{copy.step2(amountLabel)}</div>
            <a
              href={session.paypal_me_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0070ba] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#005ea6]"
            >
              {copy.openBtn(session.paypal_me_handle, amountLabel)}
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          <form onSubmit={handleConfirm} className="space-y-3 rounded-2xl border border-white/10 bg-[#040915]/80 p-4">
            <div className="text-xs font-bold text-white">{copy.step3}</div>
            <input
              type="text"
              value={payerEmail}
              onChange={(e) => setPayerEmail(e.target.value)}
              placeholder={copy.emailPh}
              className="input-apaz w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              value={payerNote}
              onChange={(e) => setPayerNote(e.target.value)}
              placeholder={copy.notePh}
              className="input-apaz w-full rounded-xl px-3.5 py-2 text-xs"
            />
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="btn-apaz flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? copy.submitting : copy.submit}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

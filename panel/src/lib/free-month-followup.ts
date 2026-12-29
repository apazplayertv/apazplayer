import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import { FREE_OFFER_NOTE_TAG } from "@/lib/free-offer";
import type { PanelLang } from "@/lib/i18n";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

const FRANCOPHONE_COUNTRIES = new Set(["FR", "BE", "CH", "LU", "MC"]);
const SPANISH_COUNTRIES = new Set(["ES", "MX", "AR", "CO", "CL", "PE", "EC", "UY", "PY", "VE", "BO", "DO", "GT", "CR", "PA", "SV", "HN", "NI"]);
const PORTUGUESE_COUNTRIES = new Set(["PT", "BR", "AO", "MZ"]);
const GERMAN_COUNTRIES = new Set(["DE", "AT"]);
const ITALIAN_COUNTRIES = new Set(["IT", "SM"]);
const DUTCH_COUNTRIES = new Set(["NL"]);
const JAPANESE_COUNTRIES = new Set(["JP"]);
const CHINESE_COUNTRIES = new Set(["CN", "TW", "HK", "SG"]);
const RUSSIAN_COUNTRIES = new Set(["RU", "UA", "KZ", "BY"]);
const ARABIC_COUNTRIES = new Set(["MA", "DZ", "TN", "EG", "AE", "SA", "QA", "KW", "BH", "OM", "JO", "LB", "IQ", "LY"]);

const J2_MIN_AGE_MS = 48 * 3_600_000; // 48h after activating +14 free days
const J5_MAX_REMAINING_MS = 3 * 86_400_000; // <= 3 days remaining (J-3 reminder for 14-day trial)

export interface FreeMonthFollowupSummary {
  checked: number;
  j2_sent: number;
  j5_sent: number;
  skipped: number;
  failed: number;
}

function getLocale(countryCode?: string | null): PanelLang {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (!cc) return "en";
  if (FRANCOPHONE_COUNTRIES.has(cc)) return "fr";
  if (SPANISH_COUNTRIES.has(cc)) return "es";
  if (PORTUGUESE_COUNTRIES.has(cc)) return "pt";
  if (GERMAN_COUNTRIES.has(cc)) return "de";
  if (ITALIAN_COUNTRIES.has(cc)) return "it";
  if (DUTCH_COUNTRIES.has(cc)) return "nl";
  if (JAPANESE_COUNTRIES.has(cc)) return "ja";
  if (CHINESE_COUNTRIES.has(cc)) return "zh";
  if (RUSSIAN_COUNTRIES.has(cc)) return "ru";
  if (ARABIC_COUNTRIES.has(cc)) return "ar";
  return "en";
}

function formatDate(iso: string, locale: PanelLang): string {
  try {
    return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : locale === "en" ? "en-GB" : locale, {
      day: "2-digit",
      month: "long",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

interface FollowupCopy {
  j5Subject: string;
  j5Body: (name: string, endLabel: string) => string;
  j2Subject: string;
  j2Body: (name: string) => string;
}

const FOLLOWUP_COPY: Record<PanelLang, FollowupCopy> = {
  fr: {
    j5Subject: "Votre essai offert de 14 jours se termine bientôt",
    j5Body: (name, endLabel) =>
      `${name ? `Bonjour ${name}` : "Bonjour"},\n\nPetit rappel : votre essai offert se termine le ${endLabel}.\n\nPour continuer sans coupure, activez votre Licence 1 An / À vie ou découvrez nos Pass VIP clé en main (3, 6 ou 12 mois) depuis l'onglet Accueil.\n\nBesoin d'aide ? Répondez simplement ici.`,
    j2Subject: "Besoin d'aide pour démarrer ?",
    j2Body: (name) =>
      `${name ? `Bonjour ${name}` : "Bonjour"},\n\nVous avez activé vos 14 jours offerts mais aucune playlist n'est encore ajoutée.\n\nAjoutez votre lien M3U / Xtream depuis l'onglet Accueil — ou, si vous n'en avez pas encore, nos Pass VIP clé en main (1, 3, 6 ou 12 mois) sont ouverts dans votre espace (paiement unique · garantie 14 jours · cumulables après votre essai offert).\n\nUne question ? Répondez ici.`,
  },
  en: {
    j5Subject: "Your 14-day free trial ends soon",
    j5Body: (name, endLabel) =>
      `${name ? `Hi ${name}` : "Hi"},\n\nQuick reminder: your free trial ends on ${endLabel}.\n\nTo keep watching without interruption, activate a 1-Year / Lifetime License or explore our turnkey VIP Passes (3, 6, or 12 months) on the Home tab.\n\nNeed help? Just reply right here.`,
    j2Subject: "Need help getting started?",
    j2Body: (name) =>
      `${name ? `Hi ${name}` : "Hi"},\n\nYou activated your 14 free days, and no playlist is added yet.\n\nAdd your M3U / Xtream link on the Home tab — or if you don't have one yet, our turnkey VIP Passes (1, 3, 6, or 12 months) are open in your Member Area (one-time payment · 14-day guarantee · starts after your free trial).\n\nAny question? Just reply here.`,
  },
  es: {
    j5Subject: "Tu prueba gratis de 14 días termina pronto",
    j5Body: (name, endLabel) =>
      `${name ? `Hola ${name}` : "Hola"},\n\nRecordatorio rápido: tu prueba gratis termina el ${endLabel}.\n\nPara seguir viendo sin interrupciones, activa tu Licencia de 1 Año / Vitalicia o descubre nuestros Pases VIP listos para usar (3, 6 o 12 meses) en la pestaña Inicio.\n\n¿Necesitas ayuda? Responde aquí mismo.`,
    j2Subject: "¿Necesitas ayuda para empezar?",
    j2Body: (name) =>
      `${name ? `Hola ${name}` : "Hola"},\n\nHas activado tus 14 días gratis, pero aún no has añadido ninguna lista.\n\nAñade tu enlace M3U / Xtream desde la pestaña Inicio — o si aún no tienes una, nuestros Pases VIP listos para usar (1, 3, 6 o 12 meses) están disponibles en tu Área de Miembros (pago único · garantía de 14 días · empieza tras tu prueba gratis).\n\n¿Alguna pregunta? Responde aquí.`,
  },
  pt: {
    j5Subject: "O seu teste grátis de 14 dias termina em breve",
    j5Body: (name, endLabel) =>
      `${name ? `Olá ${name}` : "Olá"},\n\nLembrete rápido: o seu teste grátis termina em ${endLabel}.\n\nPara continuar sem interrupções, ative uma Licença de 1 Ano / Vitalícia ou explore os nossos Passes VIP prontos a usar (3, 6 ou 12 meses) no separador Início.\n\nPrecisa de ajuda? Basta responder aqui.`,
    j2Subject: "Precisa de ajuda para começar?",
    j2Body: (name) =>
      `${name ? `Olá ${name}` : "Olá"},\n\nAtivou os seus 14 dias grátis, mas ainda não adicionou nenhuma playlist.\n\nAdicione o seu link M3U / Xtream no separador Início — ou, se ainda não tiver uma, os nossos Passes VIP prontos a usar (1, 3, 6 ou 12 meses) estão disponíveis na sua Área de Membro (pagamento único · garantia de 14 dias · começa após o seu teste grátis).\n\nAlguma dúvida? Responda aqui.`,
  },
  ar: {
    j5Subject: "تنتهي تجربتك المجانية (14 يوماً) قريباً",
    j5Body: (name, endLabel) =>
      `${name ? `مرحباً ${name}` : "مرحباً"}،\n\nتذكير سريع: تنتهي تجربتك المجانية في ${endLabel}.\n\nللاستمرار دون انقطاع، فعّل ترخيص سنة واحدة / مدى الحياة أو اكتشف باقات VIP الجاهزة (3 أو 6 أو 12 شهراً) من تبويب الرئيسية.\n\nتحتاج إلى مساعدة؟ فقط رد هنا.`,
    j2Subject: "هل تحتاج مساعدة للبدء؟",
    j2Body: (name) =>
      `${name ? `مرحباً ${name}` : "مرحباً"}،\n\nلقد فعّلت 14 يوماً مجانياً ولكن لم تتم إضافة أي قائمة تشغيل بعد.\n\nأضف رابط M3U / Xtream من تبويب الرئيسية — أو إذا لم تكن لديك واحدة بعد، فإن باقات VIP الجاهزة (1 أو 3 أو 6 أو 12 شهراً) متاحة في منطقة الأعضاء (دفعة واحدة · ضمان 14 يوماً · تبدأ بعد انتهاء تجربتك المجانية).\n\nهل لديك أي سؤال؟ رد هنا.`,
  },
  ja: {
    j5Subject: "14日間無料トライアルがまもなく終了します",
    j5Body: (name, endLabel) =>
      `${name ? `${name} 様、` : ""}こんにちは\n\n無料トライアルは ${endLabel} に終了します。\n\n中断なく視聴を続けるには、ホームタブから1年 / 永久ライセンスを有効化するか、すぐ使えるVIPパス（3・6・12ヶ月）をご確認ください。\n\nご不明な点があれば、このままご返信ください。`,
    j2Subject: "開始のお手伝いは必要ですか？",
    j2Body: (name) =>
      `${name ? `${name} 様、` : ""}こんにちは\n\n14日間無料トライアルを有効化されましたが、まだプレイリストが追加されていません。\n\nホームタブからM3U / Xtreamリンクを追加してください。まだお持ちでない場合は、メンバーエリアですぐ使えるVIPパス（1・3・6・12ヶ月）をご利用いただけます（買い切り・14日間保証・無料期間終了後に開始）。\n\nご質問があれば、こちらにご返信ください。`,
  },
  zh: {
    j5Subject: "您的 14 天免费试用即将结束",
    j5Body: (name, endLabel) =>
      `${name ? `您好 ${name}` : "您好"}，\n\n温馨提醒：您的免费试用将于 ${endLabel} 结束。\n\n如需不间断观看，请在首页标签激活 1 年 / 终身许可证，或查看我们的即用 VIP 通行证（3、6 或 12 个月）。\n\n需要帮助？直接在此回复即可。`,
    j2Subject: "需要帮助开始使用吗？",
    j2Body: (name) =>
      `${name ? `您好 ${name}` : "您好"}，\n\n您已激活 14 天免费试用，但尚未添加播放列表。\n\n请在首页标签添加您的 M3U / Xtream 链接；如果还没有，会员专区提供即用 VIP 通行证（1、3、6 或 12 个月 · 一次性付款 · 14 天保障 · 免费试用结束后开始计算）。\n\n有任何问题？直接在此回复即可。`,
  },
  ru: {
    j5Subject: "Ваш 14-дневный бесплатный период скоро закончится",
    j5Body: (name, endLabel) =>
      `${name ? `Здравствуйте, ${name}` : "Здравствуйте"},\n\nНебольшое напоминание: ваш бесплатный пробный период заканчивается ${endLabel}.\n\nЧтобы продолжить без перерывов, активируйте лицензию на 1 год / навсегда или посмотрите наши готовые VIP-пропуска (3, 6 или 12 месяцев) во вкладке «Главная».\n\nНужна помощь? Просто ответьте здесь.`,
    j2Subject: "Нужна помощь с настройкой?",
    j2Body: (name) =>
      `${name ? `Здравствуйте, ${name}` : "Здравствуйте"},\n\nВы активировали 14 бесплатных дней, но плейлист ещё не добавлен.\n\nДобавьте ссылку M3U / Xtream во вкладке «Главная» — или, если у вас её пока нет, наши готовые VIP-пропуска (1, 3, 6 или 12 месяцев) доступны в личном кабинете (разовая оплата · гарантия 14 дней · начинают действовать после бесплатного периода).\n\nЕсть вопрос? Просто ответьте здесь.`,
  },
  de: {
    j5Subject: "Dein 14-tägiger Gratis-Test endet bald",
    j5Body: (name, endLabel) =>
      `${name ? `Hallo ${name}` : "Hallo"},\n\nKurze Erinnerung: Deine kostenlose Testphase endet am ${endLabel}.\n\nUm ohne Unterbrechung weiterzuschauen, aktiviere eine 1-Jahres- / Lifetime-Lizenz oder entdecke unsere fertigen VIP-Pässe (3, 6 oder 12 Monate) im Tab „Start“.\n\nBrauchst du Hilfe? Antworte einfach hier.`,
    j2Subject: "Brauchst du Hilfe beim Start?",
    j2Body: (name) =>
      `${name ? `Hallo ${name}` : "Hallo"},\n\nDu hast deine 14 Gratis-Tage aktiviert, aber es ist noch keine Playlist hinzugefügt.\n\nFüge deinen M3U- / Xtream-Link im Tab „Start“ hinzu — oder, falls du noch keinen hast, findest du unsere fertigen VIP-Pässe (1, 3, 6 oder 12 Monate) im Mitgliederbereich (Einmalzahlung · 14 Tage Garantie · startet nach deinem Gratis-Test).\n\nNoch Fragen? Antworte einfach hier.`,
  },
  it: {
    j5Subject: "La tua prova gratuita di 14 giorni sta per scadere",
    j5Body: (name, endLabel) =>
      `${name ? `Ciao ${name}` : "Ciao"},\n\nPiccolo promemoria: la tua prova gratuita termina il ${endLabel}.\n\nPer continuare senza interruzioni, attiva una Licenza 1 Anno / A vita o scopri i nostri Pass VIP pronti all'uso (3, 6 o 12 mesi) dalla scheda Home.\n\nHai bisogno di aiuto? Rispondi semplicemente qui.`,
    j2Subject: "Serve aiuto per iniziare?",
    j2Body: (name) =>
      `${name ? `Ciao ${name}` : "Ciao"},\n\nHai attivato i tuoi 14 giorni gratis, ma non hai ancora aggiunto nessuna playlist.\n\nAggiungi il tuo link M3U / Xtream dalla scheda Home — oppure, se non ne hai ancora una, i nostri Pass VIP pronti all'uso (1, 3, 6 o 12 mesi) sono disponibili nella tua Area Membri (pagamento unico · garanzia 14 giorni · inizia dopo la tua prova gratis).\n\nHai una domanda? Rispondi qui.`,
  },
  nl: {
    j5Subject: "Je gratis proefperiode van 14 dagen loopt binnenkort af",
    j5Body: (name, endLabel) =>
      `${name ? `Hallo ${name}` : "Hallo"},\n\nKorte herinnering: je gratis proefperiode eindigt op ${endLabel}.\n\nOm zonder onderbreking verder te kijken, activeer je een 1-jaars / Lifetime-licentie of bekijk je onze kant-en-klare VIP-passen (3, 6 of 12 maanden) op het tabblad Home.\n\nHulp nodig? Antwoord gewoon hier.`,
    j2Subject: "Hulp nodig om te beginnen?",
    j2Body: (name) =>
      `${name ? `Hallo ${name}` : "Hallo"},\n\nJe hebt je 14 gratis dagen geactiveerd, maar er is nog geen afspeellijst toegevoegd.\n\nVoeg je M3U- / Xtream-link toe op het tabblad Home — of als je er nog geen hebt, vind je onze kant-en-klare VIP-passen (1, 3, 6 of 12 maanden) in je Ledenomgeving (eenmalige betaling · 14 dagen garantie · start na je gratis proefperiode).\n\nVragen? Antwoord gewoon hier.`,
  },
  pl: {
    j5Subject: "Twój 14-dniowy darmowy test wkrótce się kończy",
    j5Body: (name, endLabel) =>
      `${name ? `Cześć ${name}` : "Cześć"},\n\nKrótkie przypomnienie: Twój darmowy okres próbny kończy się ${endLabel}.\n\nAby kontynuować bez przerw, aktywuj licencję 1 rok / dożywotnią lub sprawdź gotowe pakiety VIP Pass (3, 6 lub 12 miesięcy) w zakładce Start.\n\nPotrzebujesz pomocy? Odpowiedz tutaj.`,
    j2Subject: "Potrzebujesz pomocy na start?",
    j2Body: (name) =>
      `${name ? `Cześć ${name}` : "Cześć"},\n\nAktywowałeś 14 darmowych dni, ale żadna lista nie została jeszcze dodana.\n\nDodaj swój link M3U / Xtream w zakładce Start — lub jeśli go jeszcze nie masz, nasze gotowe pakiety VIP Pass (1, 3, 6 lub 12 miesięcy) czekają w Strefie Członkowskiej (jednorazowa płatność · 14 dni gwarancji · start po darmowym okresie próbnym).\n\nPytania? Odpowiedz tutaj.`,
  },
  tr: {
    j5Subject: "14 günlük ücretsiz denemeniz yakında sona eriyor",
    j5Body: (name, endLabel) =>
      `${name ? `Merhaba ${name}` : "Merhaba"},\n\nKısa hatırlatma: ücretsiz denemeniz ${endLabel} tarihinde sona eriyor.\n\nKesintisiz devam etmek için Ana Sayfa sekmesinden 1 Yıllık / Ömür Boyu lisansınızı etkinleştirin veya hazır VIP Pass (3, 6 veya 12 ay) seçeneklerimize göz atın.\n\nYardıma mı ihtiyacınız var? Buradan yanıtlamanız yeterli.`,
    j2Subject: "Başlarken yardıma mı ihtiyacınız var?",
    j2Body: (name) =>
      `${name ? `Merhaba ${name}` : "Merhaba"},\n\n14 ücretsiz gününüzü etkinleştirdiniz ancak henüz bir liste eklenmedi.\n\nAna Sayfa sekmesinden M3U / Xtream bağlantınızı ekleyin — veya henüz yoksa hazır VIP Pass (1, 3, 6 veya 12 ay) seçeneklerimiz Üye Alanınızda sizi bekliyor (tek seferlik ödeme · 14 gün garanti · ücretsiz denemenizden sonra başlar).\n\nSorunuz mu var? Buradan yanıtlayın.`,
  },
};

/**
 * Automated, deduplicated in-thread reminders for devices on the +1 free month trial:
 * - J+2 (48h+ after claim, 0 playlists added): friendly guide to add a playlist or view turnkey VIP Passes.
 * - J-5 (<= 5 days before trial_ends_at): gentle heads-up before the free month ends.
 * Never mentions "IPTV" and never duplicates via audit_logs checks.
 */
export async function processFreeMonthFollowups(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<FreeMonthFollowupSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const summary: FreeMonthFollowupSummary = {
    checked: 0,
    j2_sent: 0,
    j5_sent: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const { data: devices, error } = await admin
      .from("devices")
      .select("id, mac_address, member_code, country_code, status, trial_ends_at, local_sources_count, note, contact_email, contact_name")
      .eq("status", "trial")
      .ilike("note", `%${FREE_OFFER_NOTE_TAG}%`)
      .gt("trial_ends_at", nowIso)
      .limit(80);

    if (error || !devices || devices.length === 0) return summary;
    summary.checked = devices.length;

    const deviceIds = devices.map((d) => String(d.id));
    const [vipVisibility, claimAuditsRes, sentAuditsRes, playlistsRes, passAuditsRes, paymentsRes] =
      await Promise.all([
        getVipPassesVisibilityState(admin),
        admin
          .from("audit_logs")
          .select("target_id, created_at")
          .eq("action", "vip.free_trial_30d_claimed")
          .in("target_id", deviceIds),
        admin
          .from("audit_logs")
          .select("target_id, action")
          .in("action", ["vip.free_month_j2_sent", "vip.free_month_j5_sent"])
          .in("target_id", deviceIds),
        admin
          .from("device_playlists")
          .select("device_id")
          .in("device_id", deviceIds),
        admin
          .from("audit_logs")
          .select("action, target_id, metadata, created_at")
          .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
          .in("target_id", deviceIds),
        admin
          .from("payments")
          .select("device_id, status, provider, metadata, completed_at, created_at")
          .eq("status", "completed")
          .in("device_id", deviceIds),
      ]);

    const claimedAtByDev = new Map<string, number>();
    for (const a of claimAuditsRes.data || []) {
      const id = String(a.target_id || "");
      const ms = Date.parse(String(a.created_at || ""));
      if (id && Number.isFinite(ms)) claimedAtByDev.set(id, ms);
    }

    const j2Sent = new Set<string>();
    const j5Sent = new Set<string>();
    for (const a of sentAuditsRes.data || []) {
      const id = String(a.target_id || "");
      if (a.action === "vip.free_month_j2_sent") j2Sent.add(id);
      if (a.action === "vip.free_month_j5_sent") j5Sent.add(id);
    }

    const hasRemotePlaylist = new Set<string>();
    for (const p of playlistsRes.data || []) {
      if (p.device_id) hasRemotePlaylist.add(String(p.device_id));
    }

    const passMaps = resolveVipPassMaps({
      audits: passAuditsRes.data || [],
      payments: paymentsRes.data || [],
      nowMs,
    });

    for (const d of devices) {
      const devId = String(d.id);
      const mac = String(d.mac_address || "").trim();
      const macNorm = mac.toUpperCase();

      // Skip members who already bought a VIP Pass
      if (passMaps.byDeviceId.has(devId) || (macNorm && passMaps.byMac.has(macNorm))) {
        summary.skipped++;
        continue;
      }

      const memberCode =
        (typeof d.member_code === "string" && d.member_code.trim().toUpperCase()) ||
        (mac ? deriveDeviceMemberCode(mac) : "");

      // Strictly respect regional geoblocking: never send VIP Pass reminders to blocked countries
      if (
        isVipRegionBlocked({
          deviceCountry: d.country_code as string | null,
          sessionCode: memberCode,
          macAddress: mac,
          blockedCountries: vipVisibility.blocked_countries,
        })
      ) {
        summary.skipped++;
        continue;
      }
      const contact = extractDeviceContact(d as Record<string, unknown>);
      const locale = getLocale(d.country_code as string | null);
      const name = (contact.name || "").trim();
      const trialEndsAt = String(d.trial_ends_at || "");
      const endsMs = Date.parse(trialEndsAt);
      const remainingMs = Number.isFinite(endsMs) ? endsMs - nowMs : Infinity;
      const localSources = Number(d.local_sources_count || 0);
      const hasAnyPlaylist = hasRemotePlaylist.has(devId) || localSources > 0;
      const claimedMs = claimedAtByDev.get(devId);

      // J-5 reminder (trial ending soon)
      const copy = FOLLOWUP_COPY[locale] || FOLLOWUP_COPY.en;
      if (!j5Sent.has(devId) && remainingMs > 0 && remainingMs <= J5_MAX_REMAINING_MS) {
        const endLabel = formatDate(trialEndsAt, locale);
        try {
          await postVipThreadMessage(admin, {
            deviceId: devId,
            macAddress: mac,
            memberCode,
            email: contact.email || "",
            subject: copy.j5Subject,
            body: copy.j5Body(name, endLabel),
            category: "activation",
          });
          await writeAuditLog({
            actorRole: "system",
            action: "vip.free_month_j5_sent",
            targetType: "device",
            targetId: devId,
            metadata: { mac, memberCode, trial_ends_at: trialEndsAt, locale, execution_id: options?.executionId },
          });
          summary.j5_sent++;
        } catch (err) {
          console.error("[free-month-followup] J-5 failed:", devId, err);
          summary.failed++;
        }
        continue;
      }

      // J+2 reminder (48h+ after claim, still 0 playlists configured)
      if (
        !j2Sent.has(devId) &&
        !hasAnyPlaylist &&
        claimedMs !== undefined &&
        nowMs - claimedMs >= J2_MIN_AGE_MS
      ) {
        try {
          await postVipThreadMessage(admin, {
            deviceId: devId,
            macAddress: mac,
            memberCode,
            email: contact.email || "",
            subject: copy.j2Subject,
            body: copy.j2Body(name),
            category: "activation",
          });
          await writeAuditLog({
            actorRole: "system",
            action: "vip.free_month_j2_sent",
            targetType: "device",
            targetId: devId,
            metadata: { mac, memberCode, locale, execution_id: options?.executionId },
          });
          summary.j2_sent++;
        } catch (err) {
          console.error("[free-month-followup] J+2 failed:", devId, err);
          summary.failed++;
        }
        continue;
      }

      summary.skipped++;
    }
  } catch (err) {
    console.error("[free-month-followup] run failed:", err);
  }

  return summary;
}

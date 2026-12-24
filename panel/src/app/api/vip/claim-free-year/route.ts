import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import {
  canDeviceClaimFreeYear,
  FREE_OFFER_DURATION_DAYS,
  FREE_OFFER_NOTE_TAG,
  getFreeOfferPlatformLabel,
} from "@/lib/free-offer";
import { normalizeLang, type PanelLang } from "@/lib/i18n";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { getVipSession } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { findDeviceByMemberCode } from "@/lib/vip-device";

export const runtime = "nodejs";

interface FreeYearActivationCopy {
  subject: (plat: string) => string;
  body: (params: { name: string; plat: string; code: string; expiresLabel: string }) => string;
}

const FREE_YEAR_ACTIVATION_MSG: Record<PanelLang, FreeYearActivationCopy> = {
  fr: {
    subject: (plat) => `+1 mois offert activé (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Bonjour ${name}` : "Bonjour"} 👋\n\nBonne nouvelle : votre +1 mois d'essai offert sur ${plat} (${code}) est maintenant activé !\n\n✅ Valable jusqu'au ${expiresLabel}\n\nProchaines étapes :\n1. Ajoutez votre playlist directement depuis votre espace membre (1 playlist incluse pendant l'essai).\n2. Ouvrez ou actualisez votre application ApazPlayer.\n3. Besoin de plusieurs playlists ? Passez à la Licence 1 An ou À vie pour débloquer les playlists illimitées.\n\nSi vous avez la moindre question, répondez-nous directement ici !`,
  },
  en: {
    subject: (plat) => `+1 free month activated (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hello ${name}` : "Hello"} 👋\n\nGreat news: your +1 free trial month on ${plat} (${code}) is now active!\n\n✅ Valid until ${expiresLabel}\n\nNext steps:\n1. Add your playlist directly from your member dashboard (1 playlist included during the trial).\n2. Open or refresh your ApazPlayer app.\n3. Need multiple playlists? Upgrade to a 1-Year or Lifetime License for unlimited playlists.\n\nIf you have any questions, simply reply right here!`,
  },
  es: {
    subject: (plat) => `+1 mes gratis activado (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hola ${name}` : "Hola"} 👋\n\n¡Buenas noticias! Tu +1 mes de prueba gratis en ${plat} (${code}) ya está activado.\n\n✅ Válido hasta el ${expiresLabel}\n\nPróximos pasos:\n1. Añade tu lista directamente desde tu espacio miembro (1 lista incluida durante la prueba).\n2. Abre o actualiza tu aplicación ApazPlayer.\n3. ¿Necesitas varias listas? Activa la Licencia 1 Año o De por vida para listas ilimitadas.\n\nSi tienes cualquier duda, respóndenos directamente aquí.`,
  },
  pt: {
    subject: (plat) => `+1 mês grátis ativado (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Olá ${name}` : "Olá"} 👋\n\nÓtima notícia: o seu +1 mês de teste grátis no ${plat} (${code}) agora está ativo!\n\n✅ Válido até ${expiresLabel}\n\nPróximos passos:\n1. Adicione a sua playlist diretamente na sua área de membro (1 playlist incluída no teste).\n2. Abra ou atualize o aplicativo ApazPlayer.\n3. Precisa de várias playlists? Ative a Licença 1 Ano ou Vitalícia para playlists ilimitadas.\n\nSe precisar de ajuda, responda diretamente aqui!`,
  },
  ar: {
    subject: (plat) => `تم تفعيل شهر مجاني إضافي (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `مرحباً ${name}` : "مرحباً"} 👋\n\nأخبار رائعة: تم تفعيل شهر تجريبي مجاني إضافي على ${plat} (${code})!\n\n✅ صالح حتى ${expiresLabel}\n\nالخطوات التالية:\n1. أضف قائمة التشغيل الخاصة بك مباشرة من مساحتك الخاصة (قائمة واحدة خلال الفترة التجريبية).\n2. افتح أو حدّث تطبيق ApazPlayer.\n3. تحتاج إلى عدة قوائم؟ فعّل ترخيص سنة أو مدى الحياة لقوائم غير محدودة.\n\nإذا احتجت إلى أي مساعدة، رد علينا مباشرة هنا!`,
  },
  ja: {
    subject: (plat) => `+1ヶ月無料トライアル有効化完了 (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `${name} 様、` : ""}こんにちは 👋\n\n${plat} (${code}) 向けの +1ヶ月無料トライアル延長が有効になりました！\n\n✅ 有効期限：${expiresLabel}\n\n次のステップ：\n1. メンバーダッシュボードからプレイリストを追加してください（トライアル中は1件まで）。\n2. ApazPlayer アプリを開くか更新してください。\n3. 複数のプレイリストを利用するには、1年または永久ライセンスをご購入ください。\n\nご不明点があればこのままご返信ください！`,
  },
  zh: {
    subject: (plat) => `+1 个月免费试用已激活 (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `您好 ${name}` : "您好"} 👋\n\n好消息：您在 ${plat} (${code}) 上的 +1 个月额外免费试用已成功激活！\n\n✅ 有效期至 ${expiresLabel}\n\n下一步：\n1. 直接在会员中心添加您的播放列表（试用期包含 1 个播放列表）。\n2. 打开或刷新 ApazPlayer 应用。\n3. 需要添加多个播放列表？升级至 1 年或终身许可证即可无限添加。\n\n如有任何疑问，请直接在此回复！`,
  },
  ru: {
    subject: (plat) => `+1 бесплатный месяц активирован (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Здравствуйте, ${name}` : "Здравствуйте"} 👋\n\nОтличные новости: +1 дополнительный бесплатный месяц для ${plat} (${code}) активирован!\n\n✅ Действует до ${expiresLabel}\n\nСледующие шаги:\n1. Добавьте плейлист прямо из личного кабинета (1 плейлист во время пробного периода).\n2. Откройте или обновите приложение ApazPlayer.\n3. Нужно несколько плейлистов? Оформите лицензию на 1 год или Навсегда для безлимитных плейлистов.\n\nЕсли нужна помощь, просто ответьте прямо здесь!`,
  },
  de: {
    subject: (plat) => `+1 Gratis-Monat aktiviert (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hallo ${name}` : "Hallo"} 👋\n\nGute Nachrichten: Dein +1 zusätzlicher Gratis-Monat für ApazPlayer auf ${plat} (${code}) ist jetzt aktiv!\n\n✅ Gültig bis ${expiresLabel}\n\nNächste Schritte:\n1. Füge deine Playlist direkt im Mitgliederbereich hinzu (1 Playlist im Testzeitraum inklusive).\n2. Öffne oder aktualisiere deine ApazPlayer-App.\n3. Mehrere Playlists gewünscht? Aktiviere die 1-Jahres- oder Lebenslang-Lizenz für unbegrenzte Playlists.\n\nBei Fragen antworte einfach direkt hier!`,
  },
  it: {
    subject: (plat) => `+1 mese gratis attivato (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Ciao ${name}` : "Ciao"} 👋\n\nOttime notizie: il tuo +1 mese di prova gratuito su ${plat} (${code}) è ora attivo!\n\n✅ Valido fino al ${expiresLabel}\n\nProssimi passi:\n1. Aggiungi la tua playlist direttamente dall'area membri (1 playlist inclusa durante la prova).\n2. Apri o aggiorna l'app ApazPlayer.\n3. Vuoi più playlist? Attiva la Licenza 1 Anno o A vita per playlist illimitate.\n\nSe hai bisogno di aiuto, rispondi direttamente qui!`,
  },
  nl: {
    subject: (plat) => `+1 gratis maand geactiveerd (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hallo ${name}` : "Hallo"} 👋\n\nGoed nieuws: je +1 extra gratis proefmaand op ${plat} (${code}) is nu actief!\n\n✅ Geldig tot ${expiresLabel}\n\nVolgende stappen:\n1. Voeg je afspeellijst direct toe vanuit je ledengebied (1 afspeellijst inbegrepen tijdens proefperiode).\n2. Open of vernieuw je ApazPlayer-app.\n3. Meerdere afspeellijsten nodig? Activeer de 1-Jaars of Levenslange licentie voor onbeperkte afspeellijsten.\n\nHeb je vragen? Antwoord gewoon direct hier!`,
  },
};

function resolveActivationLang(rawBodyLang: unknown, request: Request, countryCode?: string | null): PanelLang {
  if (typeof rawBodyLang === "string" && rawBodyLang.trim()) {
    return normalizeLang(rawBodyLang);
  }
  const acceptLang = (request.headers.get("accept-language") || "").split(",")[0]?.trim();
  if (acceptLang) {
    return normalizeLang(acceptLang);
  }
  const cc = (countryCode || "").trim().toUpperCase();
  if (cc === "FR" || cc === "BE" || cc === "LU" || cc === "MC") return "fr";
  if (cc === "ES" || cc === "MX" || cc === "AR" || cc === "CO" || cc === "CL" || cc === "PE") return "es";
  if (cc === "PT" || cc === "BR") return "pt";
  if (cc === "DE" || cc === "AT") return "de";
  if (cc === "IT") return "it";
  if (cc === "NL") return "nl";
  if (cc === "JP") return "ja";
  if (cc === "CN" || cc === "TW" || cc === "HK") return "zh";
  if (cc === "RU" || cc === "UA" || cc === "KZ") return "ru";
  if (cc === "MA" || cc === "DZ" || cc === "TN" || cc === "EG" || cc === "AE" || cc === "SA" || cc === "QA" || cc === "KW") return "ar";
  return "en";
}

function formatExpirationByLang(iso: string, lang: PanelLang): string {
  try {
    return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : lang, {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  const rateIp = getClientIp(request);
  const claimRl = checkRateLimit(`vip-claim-free:${session.code}:${rateIp}`, 6, 10 * 60_000);
  if (!claimRl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429, headers: { "Retry-After": String(claimRl.retryAfterSec) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Base de données non configurée." }, { status: 503 });
  }

  const body = await request.json().catch(() => ({} as Record<string, unknown>));

  const admin = createSupabaseAdmin();
  const baseSelect =
    "id, app_id, mac_address, platform, app_version, country_code, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note";

  let rawDevice: Record<string, unknown> | null = null;
  if (session.deviceId) {
    const { data } = await admin
      .from("devices")
      .select(baseSelect)
      .eq("id", session.deviceId)
      .maybeSingle();
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select(baseSelect)
      .eq("mac_address", session.macAddress)
      .maybeSingle();
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    rawDevice = await findDeviceByMemberCode<Record<string, unknown>>(
      admin,
      session.code,
      baseSelect,
      baseSelect
    );
  }

  if (!rawDevice) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const d = rawDevice as unknown as DeviceRow;
  const now = new Date();
  const eff = computeEffectiveLicense(d, now);

  if (d.status === "banned" || eff.status === "banned") {
    return NextResponse.json({ error: "Cet appareil est suspendu." }, { status: 403 });
  }

  if (eff.status === "active_1y" || eff.status === "active_lifetime") {
    return NextResponse.json({
      ok: true,
      already_active: true,
      status: eff.status,
      license_expires_at: d.license_expires_at,
      days_remaining: eff.daysRemaining,
    });
  }

  if (
    !canDeviceClaimFreeYear({
      platform: d.platform,
      status: d.status,
      effective_status: eff.status,
      license_activated_at: d.license_activated_at,
      note: d.note,
    })
  ) {
    return NextResponse.json(
      { error: "Cet appareil a déjà utilisé sa prolongation gratuite d'1 mois." },
      { status: 409 }
    );
  }

  // Add +1 month (30 days) on top of max(now, current trial_ends_at) so users who claim early keep their remaining 72h
  const currentTrialEndMs = d.trial_ends_at ? Date.parse(d.trial_ends_at) : 0;
  const baseMs = Number.isFinite(currentTrialEndMs) && currentTrialEndMs > now.getTime()
    ? currentTrialEndMs
    : now.getTime();
  const expiresIso = new Date(baseMs + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
  const totalDaysRemaining = Math.max(1, Math.ceil((Date.parse(expiresIso) - now.getTime()) / 86_400_000));
  const prevNote = String(d.note || "").trim();
  const nextNote = prevNote ? `${prevNote} | ${FREE_OFFER_NOTE_TAG}` : FREE_OFFER_NOTE_TAG;

  const { data: updated, error: updateErr } = await admin
    .from("devices")
    .update({
      status: "trial",
      trial_ends_at: expiresIso,
      note: nextNote.slice(0, 160),
    })
    .eq("id", d.id)
    .in("status", ["trial", "expired"])
    .select("id, status, trial_ends_at, license_expires_at")
    .maybeSingle();

  if (updateErr) {
    return NextResponse.json(
      { error: "Impossible d'activer votre mois offert pour le moment." },
      { status: 500 }
    );
  }

  if (!updated) {
    // Concurrent claim already succeeded
    return NextResponse.json({
      ok: true,
      already_active: true,
      status: "trial",
      trial_ends_at: expiresIso,
      license_expires_at: expiresIso,
      days_remaining: totalDaysRemaining,
    });
  }

  const ip = getClientIp(request);

  // Post localized 1-Year activation confirmation message to the user's VIP messaging thread
  try {
    const { data: contactRow } = await admin
      .from("devices")
      .select("note, contact_email, contact_name")
      .eq("id", d.id)
      .maybeSingle();
    const contact = extractDeviceContact((contactRow || rawDevice) as Record<string, unknown>);
    const lang = resolveActivationLang(
      body && typeof body === "object" ? (body as Record<string, unknown>).lang : null,
      request,
      d.country_code
    );
    const platLabel = getFreeOfferPlatformLabel(d.platform, lang);
    const expiresLabel = formatExpirationByLang(expiresIso, lang);
    const copy = FREE_YEAR_ACTIVATION_MSG[lang] || FREE_YEAR_ACTIVATION_MSG.en;

    await postVipThreadMessage(admin, {
      deviceId: d.id,
      macAddress: d.mac_address,
      memberCode: session.code,
      email: contact.email || "",
      subject: copy.subject(platLabel),
      body: copy.body({
        name: (contact.name || "").trim(),
        plat: platLabel,
        code: session.code,
        expiresLabel,
      }),
      category: "activation",
    });
  } catch (msgErr) {
    console.error("[vip/claim-free-year] activation confirmation message failed:", msgErr);
  }

  await writeAuditLog({
    actorRole: "device",
    action: "vip.free_trial_30d_claimed",
    targetType: "device",
    targetId: d.id,
    metadata: {
      mac: d.mac_address,
      code: session.code,
      platform: d.platform,
      country: d.country_code,
      previous_status: eff.status,
      expires_at: expiresIso,
      duration_days: FREE_OFFER_DURATION_DAYS,
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    already_active: false,
    status: "trial",
    trial_ends_at: expiresIso,
    license_expires_at: expiresIso,
    days_remaining: totalDaysRemaining,
  });
}

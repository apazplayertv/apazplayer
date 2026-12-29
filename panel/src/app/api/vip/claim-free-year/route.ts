import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import {
  canDeviceClaimFreeYear,
  FREE_OFFER_DURATION_DAYS,
  FREE_OFFER_NOTE_TAG,
  getFreeOfferPlatformLabel,
  hasDeviceClaimedFreeOffer,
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
    subject: (plat) => `+14 jours d'essai lecteur activés (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Bonjour ${name}` : "Bonjour"} 👋\n\nVos +14 jours d'essai gratuit du lecteur ApazPlayer sur ${plat} (${code}) sont actifs jusqu'au ${expiresLabel} ✅\n\nVous avez déjà une playlist à ajouter, ou vous cherchez quelque chose pour commencer ? Répondez-moi ici !`,
  },
  en: {
    subject: (plat) => `+14-day player trial activated (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hello ${name}` : "Hello"} 👋\n\nYour +14-day free trial of the ApazPlayer app on ${plat} (${code}) is active until ${expiresLabel} ✅\n\nDo you already have a playlist to add, or are you looking for something to get started? Just reply here!`,
  },
  es: {
    subject: (plat) => `+14 días de prueba del reproductor activados (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hola ${name}` : "Hola"} 👋\n\nTus +14 días de prueba gratuita de la app ApazPlayer en ${plat} (${code}) están activos hasta el ${expiresLabel} ✅\n\n¿Ya tienes una lista para añadir o buscas algo para empezar? ¡Respóndeme aquí!`,
  },
  pt: {
    subject: (plat) => `+14 dias de teste do leitor ativados (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Olá ${name}` : "Olá"} 👋\n\nOs seus +14 dias de teste gratuito da app ApazPlayer no ${plat} (${code}) estão ativos até ${expiresLabel} ✅\n\nJá tem uma playlist para adicionar ou está procurando algo para começar? Responda aqui!`,
  },
  ar: {
    subject: (plat) => `تم تفعيل تجربة المشغل +14 يوماً (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `مرحباً ${name}` : "مرحباً"} 👋\n\nتم تفعيل +14 يوماً تجربة مجانية لتطبيق ApazPlayer على ${plat} (${code}) حتى ${expiresLabel} ✅\n\nهل لديك قائمة تشغيل لإضافتها أم تبحث عن خيار للبدء؟ رد علينا هنا!`,
  },
  ja: {
    subject: (plat) => `+14日間プレーヤー体験有効化完了 (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `${name} 様、` : ""}こんにちは 👋\n\n${plat} (${code}) の ApazPlayer アプリ単体 +14日間無料体験が ${expiresLabel} まで有効です ✅\n\n追加するプレイリストはお持ちですか？それともお探しですか？このままご返信ください！`,
  },
  zh: {
    subject: (plat) => `+14 天播放器试用已激活 (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `您好 ${name}` : "您好"} 👋\n\n您在 ${plat} (${code}) 上的 ApazPlayer 应用 +14 天免费试用已激活，有效期至 ${expiresLabel} ✅\n\n您已经有要添加的播放列表了吗，还是正在寻找合适的方案？直接在这里回复即可！`,
  },
  ru: {
    subject: (plat) => `+14 дней пробы плеера активированы (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Здравствуйте, ${name}` : "Здравствуйте"} 👋\n\nВаши +14 дней бесплатной пробы приложения ApazPlayer на ${plat} (${code}) активны до ${expiresLabel} ✅\n\nУ вас уже есть плейлист или вы ищете вариант для начала? Ответьте прямо здесь!`,
  },
  de: {
    subject: (plat) => `+14 Tage Player-Test aktiviert (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hallo ${name}` : "Hallo"} 👋\n\nDeine +14 Tage kostenlose Testphase der ApazPlayer-App auf ${plat} (${code}) ist bis zum ${expiresLabel} aktiv ✅\n\nHast du schon eine Playlist zum Hinzufügen oder suchst du noch etwas zum Starten? Antworte einfach hier!`,
  },
  it: {
    subject: (plat) => `+14 giorni di prova player attivati (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Ciao ${name}` : "Ciao"} 👋\n\nI tuoi +14 giorni di prova gratuita dell'app ApazPlayer su ${plat} (${code}) sono attivi fino al ${expiresLabel} ✅\n\nHai già una playlist da aggiungere o stai cercando qualcosa per iniziare? Rispondimi qui!`,
  },
  nl: {
    subject: (plat) => `+14 dagen speler-proef geactiveerd (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Hallo ${name}` : "Hallo"} 👋\n\nJe +14 dagen gratis proef van de ApazPlayer-app op ${plat} (${code}) is actief tot ${expiresLabel} ✅\n\nHeb je al een afspeellijst om toe te voegen, of zoek je iets om te beginnen? Antwoord gewoon hier!`,
  },
  pl: {
    subject: (plat) => `+14 dni testu odtwarzacza aktywowane (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Cześć ${name}` : "Cześć"} 👋\n\nTwoje +14 dni darmowego testu aplikacji ApazPlayer na ${plat} (${code}) są aktywne do ${expiresLabel} ✅\n\nMasz już listę do dodania, czy szukasz czegoś na start? Odpowiedz tutaj!`,
  },
  tr: {
    subject: (plat) => `+14 gün oynatıcı denemesi etkinleştirildi (${plat})`,
    body: ({ name, plat, code, expiresLabel }) =>
      `${name ? `Merhaba ${name}` : "Merhaba"} 👋\n\n${plat} (${code}) üzerindeki ApazPlayer uygulama +14 gün ücretsiz denemeniz ${expiresLabel} tarihine kadar aktif ✅\n\nEklemek istediğiniz bir listeniz var mı, yoksa başlamak için bir öneri mi arıyorsunuz? Buradan yanıtlayın!`,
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
  if (cc === "PL") return "pl";
  if (cc === "TR") return "tr";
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
      { error: "Cet appareil a déjà utilisé sa prolongation gratuite de 14 jours." },
      { status: 409 }
    );
  }

  const ip = getClientIp(request);
  const platformKey = String(d.platform || "").trim().toLowerCase();

  // Anti-abuse (all platforms): allow at most 2 free +1-month claims per (IP, platform) within 90 days.
  // Users who wipe app data & reinstall still get the 72h trial, never infinite free months.
  // Scoping by platform lets a household claim on e.g. both a PS5 and a phone (or 2 PS5s) without blocking each other.
  if (platformKey && ip && ip !== "unknown") {
    const MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM = 2;
    const sinceIso = new Date(now.getTime() - 90 * 86_400_000).toISOString();
    try {
      const [{ data: sameIpDevices }, { data: recentClaimLogs }] = await Promise.all([
        admin
          .from("devices")
          .select("id, note, last_seen_at, created_at")
          .eq("platform", platformKey)
          .eq("last_ip", ip)
          .neq("id", d.id)
          .gte("last_seen_at", sinceIso)
          .limit(20),
        admin
          .from("audit_logs")
          .select("target_id, metadata")
          .eq("action", "vip.free_trial_30d_claimed")
          .eq("ip_address", ip)
          .gte("created_at", sinceIso)
          .limit(20),
      ]);

      const claimedDeviceIds = new Set<string>();
      for (const row of sameIpDevices || []) {
        const rowId = String(row.id || "");
        if (
          rowId &&
          rowId !== d.id &&
          hasDeviceClaimedFreeOffer({ note: typeof row.note === "string" ? row.note : "" })
        ) {
          claimedDeviceIds.add(rowId);
        }
      }
      const devCount = claimedDeviceIds.size;

      for (const log of recentClaimLogs || []) {
        const meta = (log.metadata || {}) as Record<string, unknown>;
        const targetId = String(log.target_id || "");
        if (
          targetId &&
          targetId !== d.id &&
          String(meta.platform || "").trim().toLowerCase() === platformKey
        ) {
          claimedDeviceIds.add(targetId);
        }
      }

      if (claimedDeviceIds.size >= MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM) {
        await writeAuditLog({
          actorRole: "device",
          action: "vip.free_trial_30d_blocked_duplicate_ip",
          targetType: "device",
          targetId: d.id,
          metadata: {
            mac: d.mac_address,
            code: session.code,
            platform: d.platform,
            reason: devCount >= MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM ? "same_ip_device_note" : "same_ip_audit_log",
            existing_claims_count: claimedDeviceIds.size,
            limit: MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM,
          },
          ipAddress: ip,
        });
        const lang = resolveActivationLang(
          body && typeof body === "object" ? (body as Record<string, unknown>).lang : null,
          request,
          d.country_code
        );
        const platLabel = getFreeOfferPlatformLabel(d.platform, lang);
        return NextResponse.json(
          {
            error:
              lang === "fr"
                ? `L'essai offert de 14 jours a déjà été utilisé sur ${MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM} appareils récemment sur ce réseau pour ${platLabel}. S'il s'agit d'un appareil supplémentaire, contactez notre support et nous vous l'activerons manuellement.`
                : `The 14-day free trial has already been used on ${MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM} devices recently on this network for ${platLabel}. If this is an additional device, please contact support and we will activate it manually.`,
            error_code: "duplicate_ip_free_offer",
          },
          { status: 409 }
        );
      }
    } catch {
      // Fail-open on transient lookup errors so legitimate customers are never blocked.
    }
  }

  // Add +14 days (FREE_OFFER_DURATION_DAYS) on top of max(now, current trial_ends_at) so users who claim early keep their remaining 72h
  const currentTrialEndMs = d.trial_ends_at ? Date.parse(d.trial_ends_at) : 0;
  const baseMs = Number.isFinite(currentTrialEndMs) && currentTrialEndMs > now.getTime()
    ? currentTrialEndMs
    : now.getTime();
  const expiresIso = new Date(baseMs + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
  const totalDaysRemaining = Math.max(1, Math.ceil((Date.parse(expiresIso) - now.getTime()) / 86_400_000));
  const prevNote = String(d.note || "").trim();
  const maxPrevLen = 160 - 3 - FREE_OFFER_NOTE_TAG.length;
  const nextNote = prevNote
    ? prevNote.length <= maxPrevLen
      ? `${prevNote} | ${FREE_OFFER_NOTE_TAG}`
      : `${prevNote.slice(0, maxPrevLen).trimEnd()} | ${FREE_OFFER_NOTE_TAG}`
    : FREE_OFFER_NOTE_TAG;

  const { data: updated, error: updateErr } = await admin
    .from("devices")
    .update({
      status: "trial",
      trial_ends_at: expiresIso,
      note: nextNote,
    })
    .eq("id", d.id)
    .in("status", ["trial", "expired"])
    .select("id, status, trial_ends_at, license_expires_at")
    .maybeSingle();

  if (updateErr) {
    return NextResponse.json(
      { error: "Impossible d'activer vos 14 jours offerts pour le moment." },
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

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccountLinkForDevice, syncAccountPlaylistsFromDevice, type AccountPlaylistRow } from "@/lib/account-sync";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense, decryptJson, encryptJson, extractHostPreview, hashSecret } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import {
  canDeviceClaimFreeYear,
  FREE_OFFER_DURATION_DAYS,
  FREE_OFFER_NOTE_TAG,
  getMaxPlaylistsForStatus,
  isDeviceLicensePaid,
} from "@/lib/free-offer";
import { normalizeLang, type PanelLang } from "@/lib/i18n";
import { isValidHttpUrl, maskPlaylistUrl, normalizePlaylistUrl } from "@/lib/playlist-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, PlaylistPayload } from "@/lib/types";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

interface PlaylistAddedCopy {
  subject: (autoMonth: boolean) => string;
  body: (params: {
    name: string;
    playlistName: string;
    autoMonth: boolean;
    expiresLabel?: string;
    isPaid: boolean;
  }) => string;
}

const PLAYLIST_ADDED_MSG: Record<PanelLang, PlaylistAddedCopy> = {
  fr: {
    subject: (autoMonth) =>
      autoMonth ? "Playlist ajoutée · +14 jours offerts activés" : "Playlist ajoutée",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Bonjour ${name},` : "Bonjour,"}\n\nVotre playlist « ${playlistName} » a bien été ajoutée et synchronisée avec votre appareil.${
        autoMonth && expiresLabel
          ? `\nVos +14 jours d'essai offerts sont également actifs jusqu'au ${expiresLabel}.`
          : ""
      }\n\nActualisez ApazPlayer si nécessaire pour la charger.${
        isPaid
          ? ""
          : "\n\nBesoin de playlists plus complètes ou de plusieurs playlists ? Activez la version complète depuis votre espace membre."
      }\n\nSi vous avez la moindre question, répondez directement ici.`,
  },
  en: {
    subject: (autoMonth) =>
      autoMonth ? "Playlist added · +14 free days activated" : "Playlist added",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Hello ${name},` : "Hello,"}\n\nYour playlist "${playlistName}" has been added and synced with your device.${
        autoMonth && expiresLabel
          ? `\nYour +14 free trial days are also active until ${expiresLabel}.`
          : ""
      }\n\nRefresh ApazPlayer if needed to load it.${
        isPaid
          ? ""
          : "\n\nNeed more complete playlists or multiple playlists? Activate the full version from your member dashboard."
      }\n\nIf you have any questions, simply reply right here.`,
  },
  es: {
    subject: (autoMonth) =>
      autoMonth ? "Lista añadida · +14 días gratis activados" : "Lista añadida",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Hola ${name},` : "Hola,"}\n\nTu lista "${playlistName}" se ha añadido y sincronizado con tu dispositivo.${
        autoMonth && expiresLabel
          ? `\nTus +14 días gratis también están activos hasta el ${expiresLabel}.`
          : ""
      }\n\nActualiza ApazPlayer si hace falta para cargarla.${
        isPaid
          ? ""
          : "\n\n¿Necesitas listas más completas o varias listas? Activa la versión completa desde tu espacio miembro."
      }\n\nSi tienes cualquier duda, responde directamente aquí.`,
  },
  pt: {
    subject: (autoMonth) =>
      autoMonth ? "Playlist adicionada · +14 dias grátis ativados" : "Playlist adicionada",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Olá ${name},` : "Olá,"}\n\nA sua playlist "${playlistName}" foi adicionada e sincronizada com o seu aparelho.${
        autoMonth && expiresLabel
          ? `\nOs seus +14 dias grátis também estão ativos até ${expiresLabel}.`
          : ""
      }\n\nAtualize o ApazPlayer se necessário para carregá-la.${
        isPaid
          ? ""
          : "\n\nPrecisa de playlists mais completas ou de várias playlists? Ative a versão completa na sua área de membro."
      }\n\nSe tiver dúvidas, responda diretamente aqui.`,
  },
  ar: {
    subject: (autoMonth) =>
      autoMonth ? "تمت إضافة القائمة · تفعيل 14 يوماً مجانياً" : "تمت إضافة قائمة التشغيل",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `مرحباً ${name}،` : "مرحباً،"}\n\nتمت إضافة قائمة التشغيل "${playlistName}" ومزامنتها مع جهازك بنجاح.${
        autoMonth && expiresLabel
          ? `\nكما تم تفعيل 14 يوماً مجانياً إضافياً حتى ${expiresLabel}.`
          : ""
      }\n\nقم بتحديث ApazPlayer إذا لزم الأمر لتحميلها.${
        isPaid
          ? ""
          : "\n\nهل تحتاج إلى قوائم أكثر شمولاً أو عدة قوائم؟ فعّل النسخة الكاملة من مساحتك الخاصة."
      }\n\nلأي سؤال، يمكنك الرد مباشرة هنا.`,
  },
  ja: {
    subject: (autoMonth) =>
      autoMonth ? "プレイリスト追加完了 · +14日間無料有効" : "プレイリスト追加完了",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `${name} 様、` : ""}こんにちは。\n\nプレイリスト「${playlistName}」が追加され、デバイスと同期されました。${
        autoMonth && expiresLabel
          ? `\n+14日間無料トライアルも ${expiresLabel} まで有効です。`
          : ""
      }\n\n必要に応じて ApazPlayer を更新して読み込んでください。${
        isPaid
          ? ""
          : "\n\nより充実したプレイリストや複数リストが必要な場合は、メンバー画面からフルバージョンを有効化してください。"
      }\n\nご不明点はこのままご返信ください。`,
  },
  zh: {
    subject: (autoMonth) =>
      autoMonth ? "播放列表已添加 · +14天免费已激活" : "播放列表已添加",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `您好 ${name}，` : "您好，"}\n\n您的播放列表“${playlistName}”已成功添加并同步至您的设备。${
        autoMonth && expiresLabel
          ? `\n您的 +14 天免费试用也已激活，有效期至 ${expiresLabel}。`
          : ""
      }\n\n如有需要，请刷新 ApazPlayer 以加载。${
        isPaid
          ? ""
          : "\n\n如需更完整的播放列表或多个列表，请在会员中心激活完整版。"
      }\n\n如有任何疑问，请直接在此回复。`,
  },
  ru: {
    subject: (autoMonth) =>
      autoMonth ? "Плейлист добавлен · +14 бесплатных дней" : "Плейлист добавлен",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Здравствуйте, ${name}!` : "Здравствуйте!"}\n\nВаш плейлист «${playlistName}» успешно добавлен и синхронизирован с устройством.${
        autoMonth && expiresLabel
          ? `\nТакже активированы +14 бесплатных дней до ${expiresLabel}.`
          : ""
      }\n\nПри необходимости обновите ApazPlayer.${
        isPaid
          ? ""
          : "\n\nНужны более полные или несколько плейлистов? Активируйте полную версию в личном кабинете."
      }\n\nЕсли есть вопросы, просто ответьте здесь.`,
  },
  de: {
    subject: (autoMonth) =>
      autoMonth ? "Playlist hinzugefügt · +14 Gratis-Tage aktiv" : "Playlist hinzugefügt",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Hallo ${name},` : "Hallo,"}\n\nDeine Playlist „${playlistName}“ wurde hinzugefügt und mit deinem Gerät synchronisiert.${
        autoMonth && expiresLabel
          ? `\nDeine +14 Gratis-Tage sind ebenfalls bis zum ${expiresLabel} aktiv.`
          : ""
      }\n\nAktualisiere ApazPlayer bei Bedarf, um sie zu laden.${
        isPaid
          ? ""
          : "\n\nDu brauchst umfangreichere oder mehrere Playlists? Aktiviere die Vollversion in deinem Mitgliederbereich."
      }\n\nBei Fragen antworte einfach direkt hier.`,
  },
  it: {
    subject: (autoMonth) =>
      autoMonth ? "Playlist aggiunta · +14 giorni gratis attivi" : "Playlist aggiunta",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Ciao ${name},` : "Ciao,"}\n\nLa tua playlist "${playlistName}" è stata aggiunta e sincronizzata con il tuo dispositivo.${
        autoMonth && expiresLabel
          ? `\nI tuoi +14 giorni gratis sono attivi fino al ${expiresLabel}.`
          : ""
      }\n\nAggiorna ApazPlayer se necessario per caricarla.${
        isPaid
          ? ""
          : "\n\nHai bisogno di playlist più complete o di più playlist? Attiva la versione completa dalla tua area membri."
      }\n\nPer qualsiasi domanda, rispondi direttamente qui.`,
  },
  nl: {
    subject: (autoMonth) =>
      autoMonth ? "Afspeellijst toegevoegd · +14 gratis dagen actief" : "Afspeellijst toegevoegd",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Hallo ${name},` : "Hallo,"}\n\nJe afspeellijst "${playlistName}" is toegevoegd en gesynchroniseerd met je apparaat.${
        autoMonth && expiresLabel
          ? `\nJe +14 gratis dagen zijn ook actief tot ${expiresLabel}.`
          : ""
      }\n\nVernieuw ApazPlayer indien nodig om deze te laden.${
        isPaid
          ? ""
          : "\n\nMeer of uitgebreidere afspeellijsten nodig? Activeer de volledige versie vanuit je ledengebied."
      }\n\nBij vragen kun je direct hier antwoorden.`,
  },
  pl: {
    subject: (autoMonth) =>
      autoMonth ? "Lista dodana · +14 darmowych dni aktywnych" : "Lista dodana",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Cześć ${name},` : "Cześć,"}\n\nTwoja lista „${playlistName}” została dodana i zsynchronizowana z Twoim urządzeniem.${
        autoMonth && expiresLabel
          ? `\nTwoje +14 darmowych dni próbnych jest również aktywne do ${expiresLabel}.`
          : ""
      }\n\nW razie potrzeby odśwież ApazPlayer, aby ją wczytać.${
        isPaid
          ? ""
          : "\n\nPotrzebujesz pełniejszej lub dodatkowej listy? Aktywuj pełną wersję w swojej Strefie Członkowskiej."
      }\n\nJeśli masz pytania, odpowiedz bezpośrednio tutaj.`,
  },
  tr: {
    subject: (autoMonth) =>
      autoMonth ? "Liste eklendi · +14 ücretsiz gün aktif" : "Liste eklendi",
    body: ({ name, playlistName, autoMonth, expiresLabel, isPaid }) =>
      `${name ? `Merhaba ${name},` : "Merhaba,"}\n\n"${playlistName}" listeniz başarıyla eklendi ve cihazınızla eşitlendi.${
        autoMonth && expiresLabel
          ? `\n+14 ücretsiz deneme gününüz de ${expiresLabel} tarihine kadar aktif.`
          : ""
      }\n\nYüklemek için gerekirse ApazPlayer'ı yenileyin.${
        isPaid
          ? ""
          : "\n\nDaha fazla listeye mi ihtiyacınız var? Üye Alanınızdan tam sürümü etkinleştirin."
      }\n\nSorunuz varsa doğrudan buradan yanıtlayabilirsiniz.`,
  },
};

function resolveMessageLang(rawLang: unknown, request: Request, countryCode?: string | null): PanelLang {
  if (typeof rawLang === "string" && rawLang.trim()) {
    return normalizeLang(rawLang);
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

const HttpUrlSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .transform((v) => normalizePlaylistUrl(v))
    .refine((v) => v.length > 0 && v.length <= maxLen && isValidHttpUrl(v), {
      message: "URL invalide (http:// ou https:// requis).",
    });

const PlaylistCreateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("m3u"),
    name: z.string().trim().min(1).max(80),
    url: HttpUrlSchema(4096),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
    lang: z.string().trim().max(12).optional(),
  }),
  z.object({
    type: z.literal("xtream"),
    name: z.string().trim().min(1).max(80),
    server: HttpUrlSchema(1024),
    username: z.string().trim().min(1).max(256),
    password: z.string().trim().min(1).max(256),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
    lang: z.string().trim().max(12).optional(),
  }),
]);

export async function GET() {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({ playlists: [] });
  }

  const admin = createSupabaseAdmin();
  const mapRow = (row: DevicePlaylistRow | AccountPlaylistRow, synced = false) => {
    let decrypted: PlaylistPayload | null = null;
    try {
      decrypted = decryptJson<PlaylistPayload>(
        row.payload_enc,
        row.payload_iv,
        row.payload_tag
      );
    } catch {
      decrypted = null;
    }

    const type =
      "type" in row && row.type ? row.type : decrypted?.type || "m3u";
    const hostPreview =
      "host_preview" in row && row.host_preview
        ? row.host_preview
        : decrypted
          ? extractHostPreview(decrypted)
          : "";

    return {
      id: row.id,
      name: row.name,
      type,
      host_preview: hostPreview,
      is_locked_by_reseller: row.is_locked_by_reseller,
      has_pin: Boolean(row.pin_hash),
      synced,
      url:
        decrypted?.type === "m3u"
          ? row.is_locked_by_reseller
            ? "••••••••"
            : maskPlaylistUrl(decrypted.url)
          : undefined,
      server:
        decrypted?.type === "xtream"
          ? row.is_locked_by_reseller
            ? "••••••••"
            : decrypted.server
          : undefined,
      username:
        decrypted?.type === "xtream"
          ? row.is_locked_by_reseller
            ? "••••"
            : decrypted.username
          : undefined,
      updated_at: row.updated_at,
    };
  };

  // Si l'appareil est lié en Sync ON, afficher les playlists partagées du compte
  // (account_playlists) afin que l'utilisateur puisse les voir et les supprimer.
  const eff = computeEffectiveLicense(device, new Date());
  const maxPlaylists = getMaxPlaylistsForStatus(eff.status, device.mac_address);
  try {
    const link = await getAccountLinkForDevice(admin, device.id);
    if (link && link.sync_enabled) {
      const { data: syncedRows, error: syncedErr } = await admin
        .from("account_playlists")
        .select("*")
        .eq("account_id", link.account_id)
        .is("deleted_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (!syncedErr && Array.isArray(syncedRows) && syncedRows.length > 0) {
        return NextResponse.json({
          playlists: (syncedRows as AccountPlaylistRow[]).map((r) => mapRow(r, true)),
          synced: true,
          max_playlists: maxPlaylists,
        });
      }
    }
  } catch {
    // Fallback transparent vers device_playlists
  }

  const { data, error } = await admin
    .from("device_playlists")
    .select("*")
    .eq("device_id", device.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load playlists.", error_code: "playlist_load_failed" },
      { status: 500 }
    );
  }

  const playlists = ((data || []) as DevicePlaylistRow[]).map((row) => mapRow(row, false));

  return NextResponse.json({ playlists, max_playlists: maxPlaylists });
}

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json(
      {
        error: "No ApazPlayer device linked to this member code.",
        error_code: "device_not_found",
      },
      { status: 404 }
    );
  }

  let body: z.infer<typeof PlaylistCreateSchema>;
  try {
    body = PlaylistCreateSchema.parse(await request.json());
  } catch (err) {
    const issues = err instanceof z.ZodError ? err.issues : [];
    const errorFields = Array.from(
      new Set(
        issues
          .map((i) => String(i.path[0] ?? "").trim())
          .filter(Boolean)
      )
    );
    const issueCodes = Array.from(new Set(issues.map((i) => i.code)));
    const firstField = errorFields[0] || null;
    const fieldHint =
      errorFields.length > 0 ? ` (${errorFields.join(", ")})` : "";
    return NextResponse.json(
      {
        error: `Invalid playlist details${fieldHint}. Please check the URL (http:// or https://) and required fields.`,
        error_code: "invalid_playlist_input",
        error_field: firstField,
        error_fields: errorFields,
        issue_codes: issueCodes,
      },
      { status: 400 }
    );
  }

  const payload: PlaylistPayload =
    body.type === "m3u"
      ? { type: "m3u", url: body.url }
      : {
          type: "xtream",
          server: body.server.replace(/\/+$/, ""),
          username: body.username,
          password: body.password,
        };

  const encrypted = encryptJson(payload);
  const hostPreview = extractHostPreview(payload);
  const pinHash = body.pin ? hashSecret(body.pin) : null;

  const admin = createSupabaseAdmin();

  const eff = computeEffectiveLicense(device, new Date());
  const maxPlaylists = getMaxPlaylistsForStatus(eff.status, device.mac_address);
  if (maxPlaylists !== null) {
    const { count: existingCount } = await admin
      .from("device_playlists")
      .select("id", { count: "exact", head: true })
      .eq("device_id", device.id);
    if ((existingCount ?? 0) >= maxPlaylists) {
      const errorMessage =
        eff.status === "active_lifetime"
          ? `Votre Licence À vie est limitée à ${maxPlaylists} playlists.`
          : eff.status === "active_1y"
            ? `Votre Licence 1 An est limitée à ${maxPlaylists} playlists. Passez à la Licence À vie pour ajouter jusqu'à 10 playlists.`
            : "Votre essai gratuit est limité à 1 playlist. Activez une Licence 1 An (jusqu'à 3 playlists) ou À vie (jusqu'à 10 playlists).";
      return NextResponse.json(
        {
          error: errorMessage,
          error_code: "playlist_limit_reached",
          max_playlists: maxPlaylists,
        },
        { status: 403 }
      );
    }
  }

  const { data: created, error } = await admin
    .from("device_playlists")
    .insert({
      device_id: device.id,
      name: body.name,
      type: body.type,
      payload_enc: encrypted.enc,
      payload_iv: encrypted.iv,
      payload_tag: encrypted.tag,
      host_preview: hostPreview,
      pin_hash: pinHash,
      is_locked_by_reseller: false,
    })
    .select("id, name, type, host_preview, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Unable to add this playlist.", error_code: "playlist_add_failed" },
      { status: 500 }
    );
  }

  await admin
    .from("devices")
    .update({ playlists_version: (device.playlists_version || 0) + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer l'ajout de playlist
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "vip.playlist.add",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: created.id, type: body.type, host: hostPreview },
  });

  // Auto-activate +14 free days on first playlist add (zero friction, real DB activation)
  let freeMonthAutoActivated = false;
  let freeMonthExpiresAt: string | null = null;
  let freeMonthDaysRemaining: number | null = null;

  try {
    const now = new Date();
    const canClaim = canDeviceClaimFreeYear({
      platform: device.platform,
      status: device.status,
      effective_status: eff.status,
      license_activated_at: device.license_activated_at,
      note: device.note,
    });

    if (canClaim) {
      const currentTrialEndMs = device.trial_ends_at ? Date.parse(device.trial_ends_at) : 0;
      const baseMs =
        Number.isFinite(currentTrialEndMs) && currentTrialEndMs > now.getTime()
          ? currentTrialEndMs
          : now.getTime();
      const expiresIso = new Date(baseMs + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
      const totalDaysRemaining = Math.max(
        1,
        Math.ceil((Date.parse(expiresIso) - now.getTime()) / 86_400_000)
      );
      const prevNote = String(device.note || "").trim();
      const maxPrevLen = 160 - 3 - FREE_OFFER_NOTE_TAG.length;
      const nextNote = prevNote
        ? prevNote.length <= maxPrevLen
          ? `${prevNote} | ${FREE_OFFER_NOTE_TAG}`
          : `${prevNote.slice(0, maxPrevLen).trimEnd()} | ${FREE_OFFER_NOTE_TAG}`
        : FREE_OFFER_NOTE_TAG;

      const { data: claimedDev, error: claimErr } = await admin
        .from("devices")
        .update({
          status: "trial",
          trial_ends_at: expiresIso,
          note: nextNote,
        })
        .eq("id", device.id)
        .in("status", ["trial", "expired"])
        .select("id")
        .maybeSingle();

      if (!claimErr && claimedDev) {
        freeMonthAutoActivated = true;
        freeMonthExpiresAt = expiresIso;
        freeMonthDaysRemaining = totalDaysRemaining;

        await writeAuditLog({
          actorRole: "device",
          action: "vip.free_trial_30d_claimed",
          targetType: "device",
          targetId: device.id,
          metadata: {
            mac: device.mac_address,
            code: session.code,
            platform: device.platform,
            country: device.country_code,
            previous_status: eff.status,
            expires_at: expiresIso,
            duration_days: FREE_OFFER_DURATION_DAYS,
            trigger: "auto_first_playlist",
          },
        });
      }
    }
  } catch (err) {
    console.error("[vip/playlists] auto +1 month activation failed:", err);
  }

  // Send automatic confirmation message into the member's Messages thread
  try {
    const { data: contactRow } = await admin
      .from("devices")
      .select("note, contact_email, contact_name")
      .eq("id", device.id)
      .maybeSingle();
    const contact = extractDeviceContact((contactRow || device) as Record<string, unknown>);
    const msgLang = resolveMessageLang(body.lang, request, device.country_code);
    const copy = PLAYLIST_ADDED_MSG[msgLang] || PLAYLIST_ADDED_MSG.en;
    const expiresLabel = freeMonthExpiresAt
      ? formatExpirationByLang(freeMonthExpiresAt, msgLang)
      : undefined;

    await postVipThreadMessage(admin, {
      deviceId: device.id,
      macAddress: device.mac_address,
      memberCode: session.code,
      email: contact.email || "",
      subject: copy.subject(freeMonthAutoActivated),
      body: copy.body({
        name: (contact.name || "").trim(),
        playlistName: body.name,
        autoMonth: freeMonthAutoActivated,
        expiresLabel,
        isPaid: isDeviceLicensePaid(eff.status),
      }),
      category: "activation",
    });
  } catch (msgErr) {
    console.error("[vip/playlists] auto confirmation message failed:", msgErr);
  }

  return NextResponse.json(
    {
      playlist: created,
      free_month_auto_activated: freeMonthAutoActivated,
      ...(freeMonthAutoActivated
        ? {
            trial_ends_at: freeMonthExpiresAt,
            days_remaining: freeMonthDaysRemaining,
          }
        : {}),
    },
    { status: 201 }
  );
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchLatestAppVersions } from "@/lib/app-version";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import type { MailLocale } from "@/lib/mail";
import { normalizeMailLocale } from "@/lib/welcome-email";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";

import { isVersionBelow } from "@/lib/ps5-update-nudge-rules";
export { isVersionBelow };

const AUDIT_ACTION = "vip.ps5_update_nudge_sent";
const MIN_TARGET_VERSION = "1.0.60";
const ACTIVE_LOOKBACK_MS = 72 * 3_600_000;
const MAX_PER_RUN = 15;
const PS5_DOWNLOAD_URL = "https://apazplayer.com/api/download?target=ps5";

function buildUpdateMessage(params: {
  locale: MailLocale;
  currentVersion: string;
  latestVersion: string;
}): { subject: string; body: string } {
  const cur = `v${params.currentVersion.replace(/^v/i, "")}`;
  const lat = `v${params.latestVersion.replace(/^v/i, "")}`;
  switch (params.locale) {
    case "fr":
      return {
        subject: `Mise à jour PS5 disponible (${lat})`,
        body: [
          `Bonjour 👋`,
          "",
          `Votre PS5 utilise actuellement une ancienne version d'ApazPlayer (${cur}).`,
          `Pour profiter de la meilleure expérience (fluidité, corrections et nouveautés), passez à la dernière version ${lat} 🎮`,
          "",
          "Elle est disponible directement sur Prospero Store ou ici :",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Ne supprimez pas le dossier /data/apazplayer pour conserver votre identifiant et vos playlists.",
        ].join("\n"),
      };
    case "es":
      return {
        subject: `Actualización PS5 disponible (${lat})`,
        body: [
          `¡Hola! 👋`,
          "",
          `Tu PS5 usa actualmente una versión antigua de ApazPlayer (${cur}).`,
          `Para disfrutar de la mejor experiencia (fluidez, mejoras y correcciones), actualiza a la última versión ${lat} 🎮`,
          "",
          "Disponible en Prospero Store o descarga directa aquí:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ No borres la carpeta /data/apazplayer para conservar tu licencia y tus listas.",
        ].join("\n"),
      };
    case "pt":
      return {
        subject: `Atualização PS5 disponível (${lat})`,
        body: [
          `Olá! 👋`,
          "",
          `A sua PS5 está a usar uma versão antiga do ApazPlayer (${cur}).`,
          `Para ter a melhor experiência, atualize para a versão mais recente ${lat} 🎮`,
          "",
          "Disponível na Prospero Store ou transferência direta aqui:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Não apague a pasta /data/apazplayer para manter o seu ID e as suas listas.",
        ].join("\n"),
      };
    case "ar":
      return {
        subject: `تحديث PS5 متاح الآن (${lat})`,
        body: [
          `مرحباً 👋`,
          "",
          `جهاز PS5 الخاص بك يعمل حالياً بإصدار قديم من ApazPlayer (${cur}).`,
          `للحصول على أفضل تجربة، يرجى التحديث إلى أحدث إصدار ${lat} 🎮`,
          "",
          "متاح مباشرة على Prospero Store أو عبر الرابط المباشر:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ لا تحذف المجلد /data/apazplayer للحفاظ على هويتك وقوائمك.",
        ].join("\n"),
      };
    case "de":
      return {
        subject: `PS5-Update verfügbar (${lat})`,
        body: [
          `Hallo! 👋`,
          "",
          `Deine PS5 nutzt noch eine ältere Version von ApazPlayer (${cur}).`,
          `Für das beste Erlebnis aktualisiere bitte auf die neueste Version ${lat} 🎮`,
          "",
          "Verfügbar im Prospero Store oder direkt hier:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Bitte lösche den Ordner /data/apazplayer nicht, damit deine ID und Playlists erhalten bleiben.",
        ].join("\n"),
      };
    case "it":
      return {
        subject: `Aggiornamento PS5 disponibile (${lat})`,
        body: [
          `Ciao! 👋`,
          "",
          `La tua PS5 sta usando una versione precedente di ApazPlayer (${cur}).`,
          `Per la migliore esperienza, aggiorna all'ultima versione ${lat} 🎮`,
          "",
          "Disponibile su Prospero Store o download diretto qui:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Non eliminare la cartella /data/apazplayer per conservare ID e playlist.",
        ].join("\n"),
      };
    case "nl":
      return {
        subject: `PS5-update beschikbaar (${lat})`,
        body: [
          `Hallo! 👋`,
          "",
          `Je PS5 gebruikt nog een oudere versie van ApazPlayer (${cur}).`,
          `Update naar de nieuwste versie ${lat} voor de beste ervaring 🎮`,
          "",
          "Beschikbaar in de Prospero Store of direct hier:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Verwijder de map /data/apazplayer niet om je ID en playlists te behouden.",
        ].join("\n"),
      };
    case "ru":
      return {
        subject: `Доступно обновление PS5 (${lat})`,
        body: [
          `Здравствуйте! 👋`,
          "",
          `На вашей PS5 установлена старая версия ApazPlayer (${cur}).`,
          `Обновитесь до последней версии ${lat} для лучшей работы приложения 🎮`,
          "",
          "Доступно в Prospero Store или по прямой ссылке:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Не удаляйте папку /data/apazplayer, чтобы сохранить ваш ID и плейлисты.",
        ].join("\n"),
      };
    case "ja":
      return {
        subject: `PS5アップデート公開 (${lat})`,
        body: [
          `こんにちは！ 👋`,
          "",
          `お使いのPS5は旧バージョンのApazPlayer (${cur}) です。`,
          `快適にご利用いただくため、最新バージョン ${lat} へ更新してください 🎮`,
          "",
          "Prospero Store またはこちらから直接ダウンロードできます：",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ IDとプレイリストを保持するため、/data/apazplayer フォルダは削除しないでください。",
        ].join("\n"),
      };
    case "zh":
      return {
        subject: `PS5 新版本可用 (${lat})`,
        body: [
          `您好！ 👋`,
          "",
          `您的 PS5 当前使用的是旧版 ApazPlayer (${cur})。`,
          `为获得最佳体验，请升级到最新版本 ${lat} 🎮`,
          "",
          "可在 Prospero Store 更新，或直接在此下载：",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ 请勿删除 /data/apazplayer 文件夹，以保留您的设备 ID 和播放列表。",
        ].join("\n"),
      };
    default:
      return {
        subject: `PS5 update available (${lat})`,
        body: [
          `Hello! 👋`,
          "",
          `Your PS5 is currently running an older version of ApazPlayer (${cur}).`,
          `For the best experience (smoothness, fixes and latest features), please update to ${lat} 🎮`,
          "",
          "It is available directly on Prospero Store or here:",
          PS5_DOWNLOAD_URL,
          "",
          "⚠️ Do not delete the /data/apazplayer folder so you keep your device ID and playlists.",
        ].join("\n"),
      };
  }
}

export interface Ps5UpdateNudgeSummary {
  checked: number;
  sent: number;
  skipped: number;
  failed: number;
}

/**
 * Sends a single, deduplicated VIP message to active PS5 devices running < 1.0.60,
 * inviting them to update to the latest PS5 release.
 */
export async function processPs5UpdateNudges(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<Ps5UpdateNudgeSummary> {
  const summary: Ps5UpdateNudgeSummary = {
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const nowMs = (options?.now ?? new Date()).getTime();
    const sinceIso = new Date(nowMs - ACTIVE_LOOKBACK_MS).toISOString();
    const latestVersions = await fetchLatestAppVersions().catch(() => null);
    const latestPs5 = (latestVersions?.ps5 || "1.0.79").replace(/^v/i, "");

    const { data: devs, error } = await admin
      .from("devices")
      .select("id, mac_address, member_code, app_version, country_code, contact_email, contact_name, note")
      .eq("platform", "ps5")
      .gte("last_seen_at", sinceIso)
      .order("last_seen_at", { ascending: false })
      .limit(250);

    if (error || !devs || devs.length === 0) return summary;

    const candidates = devs.filter((d) => isVersionBelow(d.app_version, MIN_TARGET_VERSION));
    summary.checked = candidates.length;
    if (candidates.length === 0) return summary;

    const candIds = candidates.map((d) => String(d.id));
    const { data: sentRows } = await admin
      .from("audit_logs")
      .select("target_id")
      .eq("action", AUDIT_ACTION)
      .in("target_id", candIds);

    const alreadySent = new Set<string>(
      (sentRows || []).map((r) => String(r.target_id || "")).filter(Boolean)
    );

    for (const d of candidates) {
      if (summary.sent >= MAX_PER_RUN) break;
      const devId = String(d.id);
      if (alreadySent.has(devId)) {
        summary.skipped++;
        continue;
      }

      const mac = String(d.mac_address || "").trim();
      const memberCode =
        (typeof d.member_code === "string" && d.member_code.trim().toUpperCase()) ||
        (mac ? deriveDeviceMemberCode(mac) : "");
      if (!memberCode) {
        summary.skipped++;
        continue;
      }

      const contact = extractDeviceContact(d as Record<string, unknown>);
      const locale = normalizeMailLocale(null, (d.country_code as string | null) || null);
      const msg = buildUpdateMessage({
        locale,
        currentVersion: String(d.app_version || ""),
        latestVersion: latestPs5,
      });

      try {
        await postVipThreadMessage(admin, {
          deviceId: devId,
          macAddress: mac,
          memberCode,
          email: contact.email || "",
          subject: msg.subject,
          body: msg.body,
          category: "support",
        });

        await writeAuditLog({
          actorRole: "system",
          action: AUDIT_ACTION,
          targetType: "device",
          targetId: devId,
          metadata: {
            mac,
            memberCode,
            current_version: d.app_version,
            latest_version: latestPs5,
            locale,
            ...(options?.executionId ? { execution_id: options.executionId } : {}),
          },
        });
        summary.sent++;
      } catch (err) {
        console.error("[ps5-update-nudge] failed for", memberCode, err);
        summary.failed++;
      }
    }
  } catch (err) {
    console.error("[ps5-update-nudge] run failed:", err);
  }

  return summary;
}

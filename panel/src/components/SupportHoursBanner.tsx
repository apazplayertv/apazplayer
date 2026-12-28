"use client";

import React, { useEffect, useState } from "react";
import type { PanelLang } from "@/lib/i18n";
import {
  DEFAULT_SUPPORT_PRESENCE,
  formatCountdown,
  getUserTimeZone,
  resolveEffectiveSupportStatus,
  type EffectiveHumanSupportStatus,
  type SupportPresenceConfig,
  type SupportPresenceReason,
} from "@/lib/support-hours";

interface HoursCopy {
  aiLabel: string;
  aiStatus: string;
  humanLabel: string;
  openBadge: string;
  onlineBadge: string;
  closedBadge: string;
  awayBadge: string;
  returningSoonBadge: string;
  closesIn: (time: string, countdown: string) => string;
  opensIn: (time: string, countdown: string) => string;
  backAt: (time: string, countdown: string) => string;
  returningSoonText: string;
  awayNoEtaText: string;
  localTimeNote: string;
  closedHint: string;
  everyDay: string;
  reasons: Record<SupportPresenceReason, string>;
}

const LOCALE_BY_LANG: Record<PanelLang, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  pt: "pt-PT",
  ar: "ar",
  ja: "ja-JP",
  zh: "zh-CN",
  ru: "ru-RU",
  de: "de-DE",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  tr: "tr-TR",
};

const COPY: Record<PanelLang, HoursCopy> = {
  fr: {
    aiLabel: "Assistant ApazPlayer",
    aiStatus: "24/24 · 7/7",
    humanLabel: "Support humain",
    openBadge: "Ouvert",
    onlineBadge: "En ligne",
    closedBadge: "Fermé",
    awayBadge: "Hors ligne",
    returningSoonBadge: "Bientôt",
    closesIn: (t, cd) => `Ferme à ${t} (dans ${cd})`,
    opensIn: (t, cd) => `Ouvre à ${t} (dans ${cd})`,
    backAt: (t, cd) => `Retour à ${t} (${cd})`,
    returningSoonText: "Retour imminent",
    awayNoEtaText: "Temporairement absent",
    localTimeNote: "heure locale",
    closedHint: "Laissez un message ou utilisez l'IA en attendant.",
    everyDay: "7j/7",
    reasons: {
      break: "En pause",
      back_soon: "De retour bientôt",
      away: "Indisponible",
      after_hours: "Hors horaires",
      holiday: "Fermeture exceptionnelle",
    },
  },
  en: {
    aiLabel: "ApazPlayer Assistant",
    aiStatus: "24/7",
    humanLabel: "Human support",
    openBadge: "Open",
    onlineBadge: "Online",
    closedBadge: "Closed",
    awayBadge: "Offline",
    returningSoonBadge: "Soon",
    closesIn: (t, cd) => `Closes at ${t} (in ${cd})`,
    opensIn: (t, cd) => `Opens at ${t} (in ${cd})`,
    backAt: (t, cd) => `Back at ${t} (${cd})`,
    returningSoonText: "Back shortly",
    awayNoEtaText: "Temporarily away",
    localTimeNote: "local time",
    closedHint: "Leave a message or ask the AI in the meantime.",
    everyDay: "7/7",
    reasons: {
      break: "On a break",
      back_soon: "Back soon",
      away: "Unavailable",
      after_hours: "After hours",
      holiday: "Temporarily closed",
    },
  },
  es: {
    aiLabel: "Asistente ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "Soporte humano",
    openBadge: "Abierto",
    onlineBadge: "En línea",
    closedBadge: "Cerrado",
    awayBadge: "Desconectado",
    returningSoonBadge: "Pronto",
    closesIn: (t, cd) => `Cierra a las ${t} (en ${cd})`,
    opensIn: (t, cd) => `Abre a las ${t} (en ${cd})`,
    backAt: (t, cd) => `Regresa a las ${t} (${cd})`,
    returningSoonText: "Regreso en breve",
    awayNoEtaText: "Temporalmente ausente",
    localTimeNote: "hora local",
    closedHint: "Deja un mensaje o usa la IA mientras tanto.",
    everyDay: "7/7",
    reasons: {
      break: "En pausa",
      back_soon: "Vuelve pronto",
      away: "No disponible",
      after_hours: "Fuera de horario",
      holiday: "Cierre temporal",
    },
  },
  pt: {
    aiLabel: "Assistente ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "Suporte humano",
    openBadge: "Aberto",
    onlineBadge: "Online",
    closedBadge: "Fechado",
    awayBadge: "Offline",
    returningSoonBadge: "Em breve",
    closesIn: (t, cd) => `Fecha às ${t} (em ${cd})`,
    opensIn: (t, cd) => `Abre às ${t} (em ${cd})`,
    backAt: (t, cd) => `Retorno às ${t} (${cd})`,
    returningSoonText: "Retorno em breve",
    awayNoEtaText: "Temporariamente ausente",
    localTimeNote: "hora local",
    closedHint: "Deixe uma mensagem ou use a IA entretanto.",
    everyDay: "7/7",
    reasons: {
      break: "Em pausa",
      back_soon: "De volta em breve",
      away: "Indisponível",
      after_hours: "Fora do horário",
      holiday: "Encerramento temporário",
    },
  },
  ar: {
    aiLabel: "مساعد ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "الدعم البشري",
    openBadge: "متاح",
    onlineBadge: "متصل",
    closedBadge: "مغلق",
    awayBadge: "غير متصل",
    returningSoonBadge: "قريبًا",
    closesIn: (t, cd) => `يغلق عند ${t} (خلال ${cd})`,
    opensIn: (t, cd) => `يفتح عند ${t} (خلال ${cd})`,
    backAt: (t, cd) => `العودة ${t} (${cd})`,
    returningSoonText: "العودة خلال لحظات",
    awayNoEtaText: "غير متاح حاليًا",
    localTimeNote: "التوقيت المحلي",
    closedHint: "يمكنك ترك رسالة أو استخدام المساعد الذكي حتى نعود.",
    everyDay: "7/7",
    reasons: {
      break: "استراحة قصيرة",
      back_soon: "نعود قريبًا",
      away: "غير متاح",
      after_hours: "خارج أوقات العمل",
      holiday: "إغلاق مؤقت",
    },
  },
  ja: {
    aiLabel: "ApazPlayer アシスタント",
    aiStatus: "24/7",
    humanLabel: "有人サポート",
    openBadge: "受付中",
    onlineBadge: "オンライン",
    closedBadge: "時間外",
    awayBadge: "オフライン",
    returningSoonBadge: "まもなく",
    closesIn: (t, cd) => `${t} 終了（あと ${cd}）`,
    opensIn: (t, cd) => `${t} 開始（あと ${cd}）`,
    backAt: (t, cd) => `${t} 復帰予定（${cd}）`,
    returningSoonText: "まもなく戻ります",
    awayNoEtaText: "一時的に離席しています",
    localTimeNote: "現地時間",
    closedHint: "お急ぎの場合はAIをご利用いただくか、メッセージを残してください。",
    everyDay: "毎日",
    reasons: {
      break: "休憩中",
      back_soon: "まもなく復帰",
      away: "離席中",
      after_hours: "営業時間外",
      holiday: "臨時休業",
    },
  },
  zh: {
    aiLabel: "ApazPlayer 助手",
    aiStatus: "24/7",
    humanLabel: "人工客服",
    openBadge: "在线",
    onlineBadge: "在线",
    closedBadge: "休息中",
    awayBadge: "离线",
    returningSoonBadge: "即将回来",
    closesIn: (t, cd) => `${t} 结束（还有 ${cd}）`,
    opensIn: (t, cd) => `${t} 开启（还有 ${cd}）`,
    backAt: (t, cd) => `预计 ${t} 回来（${cd}）`,
    returningSoonText: "预计很快回来",
    awayNoEtaText: "暂时无法回复",
    localTimeNote: "当地时间",
    closedHint: "您可先留言或使用 AI 助手获取帮助。",
    everyDay: "每天",
    reasons: {
      break: "短暂休息",
      back_soon: "很快回来",
      away: "暂时不在",
      after_hours: "非工作时间",
      holiday: "临时休息",
    },
  },
  ru: {
    aiLabel: "Ассистент ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "Поддержка",
    openBadge: "Открыто",
    onlineBadge: "В сети",
    closedBadge: "Закрыто",
    awayBadge: "Не в сети",
    returningSoonBadge: "Скоро",
    closesIn: (t, cd) => `Закроется в ${t} (через ${cd})`,
    opensIn: (t, cd) => `Откроется в ${t} (через ${cd})`,
    backAt: (t, cd) => `Вернётся в ${t} (${cd})`,
    returningSoonText: "Скоро вернётся",
    awayNoEtaText: "Временно недоступно",
    localTimeNote: "местное время",
    closedHint: "Оставьте сообщение или обратитесь к ИИ.",
    everyDay: "7/7",
    reasons: {
      break: "Перерыв",
      back_soon: "Скоро вернусь",
      away: "Нет на месте",
      after_hours: "Вне графика",
      holiday: "Временно закрыто",
    },
  },
  de: {
    aiLabel: "ApazPlayer Assistent",
    aiStatus: "24/7",
    humanLabel: "Support",
    openBadge: "Geöffnet",
    onlineBadge: "Online",
    closedBadge: "Geschlossen",
    awayBadge: "Offline",
    returningSoonBadge: "Gleich zurück",
    closesIn: (t, cd) => `Schließt um ${t} (in ${cd})`,
    opensIn: (t, cd) => `Öffnet um ${t} (in ${cd})`,
    backAt: (t, cd) => `Zurück um ${t} (${cd})`,
    returningSoonText: "Gleich zurück",
    awayNoEtaText: "Vorübergehend nicht erreichbar",
    localTimeNote: "Ortszeit",
    closedHint: "Hinterlasse eine Nachricht oder frag die KI.",
    everyDay: "7/7",
    reasons: {
      break: "Pause",
      back_soon: "Gleich zurück",
      away: "Abwesend",
      after_hours: "Außerhalb der Zeiten",
      holiday: "Vorübergehend geschlossen",
    },
  },
  it: {
    aiLabel: "Assistente ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "Supporto umano",
    openBadge: "Aperto",
    onlineBadge: "Online",
    closedBadge: "Chiuso",
    awayBadge: "Offline",
    returningSoonBadge: "A breve",
    closesIn: (t, cd) => `Chiude alle ${t} (tra ${cd})`,
    opensIn: (t, cd) => `Apre alle ${t} (tra ${cd})`,
    backAt: (t, cd) => `Rientro alle ${t} (${cd})`,
    returningSoonText: "Rientro a breve",
    awayNoEtaText: "Temporaneamente assente",
    localTimeNote: "ora locale",
    closedHint: "Lascia un messaggio o usa l'IA nel frattempo.",
    everyDay: "7/7",
    reasons: {
      break: "In pausa",
      back_soon: "Torna presto",
      away: "Non disponibile",
      after_hours: "Fuori orario",
      holiday: "Chiusura temporanea",
    },
  },
  nl: {
    aiLabel: "ApazPlayer Assistent",
    aiStatus: "24/7",
    humanLabel: "Support",
    openBadge: "Open",
    onlineBadge: "Online",
    closedBadge: "Gesloten",
    awayBadge: "Offline",
    returningSoonBadge: "Zo terug",
    closesIn: (t, cd) => `Sluit om ${t} (over ${cd})`,
    opensIn: (t, cd) => `Opent om ${t} (over ${cd})`,
    backAt: (t, cd) => `Terug om ${t} (${cd})`,
    returningSoonText: "Binnenkort terug",
    awayNoEtaText: "Tijdelijk afwezig",
    localTimeNote: "lokale tijd",
    closedHint: "Laat een bericht achter of gebruik ondertussen de AI.",
    everyDay: "7/7",
    reasons: {
      break: "Pauze",
      back_soon: "Zo terug",
      away: "Niet beschikbaar",
      after_hours: "Buiten openingstijden",
      holiday: "Tijdelijk gesloten",
    },
  },
  pl: {
    aiLabel: "Asystent ApazPlayer",
    aiStatus: "24/7",
    humanLabel: "Wsparcie",
    openBadge: "Otwarte",
    onlineBadge: "Online",
    closedBadge: "Zamknięte",
    awayBadge: "Offline",
    returningSoonBadge: "Zaraz wracamy",
    closesIn: (t, cd) => `Zamknięcie o ${t} (za ${cd})`,
    opensIn: (t, cd) => `Otwarcie o ${t} (za ${cd})`,
    backAt: (t, cd) => `Powrót o ${t} (${cd})`,
    returningSoonText: "Wracamy lada chwila",
    awayNoEtaText: "Chwilowo niedostępni",
    localTimeNote: "czas lokalny",
    closedHint: "Zostaw wiadomość lub użyj AI w międzyczasie.",
    everyDay: "7/7",
    reasons: {
      break: "Przerwa",
      back_soon: "Zaraz wracamy",
      away: "Niedostępni",
      after_hours: "Poza godzinami pracy",
      holiday: "Tymczasowo zamknięte",
    },
  },
  tr: {
    aiLabel: "ApazPlayer Asistanı",
    aiStatus: "7/24",
    humanLabel: "Destek",
    openBadge: "Açık",
    onlineBadge: "Çevrimiçi",
    closedBadge: "Kapalı",
    awayBadge: "Çevrimdışı",
    returningSoonBadge: "Yakında",
    closesIn: (t, cd) => `${t} saatinde kapanır (${cd} sonra)`,
    opensIn: (t, cd) => `${t} saatinde açılır (${cd} sonra)`,
    backAt: (t, cd) => `${t} saatinde döner (${cd})`,
    returningSoonText: "Birazdan dönüyoruz",
    awayNoEtaText: "Geçici olarak çevrimdışı",
    localTimeNote: "yerel saat",
    closedHint: "Bu arada mesaj bırakın veya AI'yı kullanın.",
    everyDay: "7/7",
    reasons: {
      break: "Mola",
      back_soon: "Birazdan dönüyoruz",
      away: "Müsait değil",
      after_hours: "Mesai saatleri dışında",
      holiday: "Geçici olarak kapalı",
    },
  },
};

export function SupportHoursBanner({
  lang,
  compact = false,
}: {
  lang: PanelLang;
  compact?: boolean;
}) {
  const [presence, setPresence] = useState<SupportPresenceConfig>(DEFAULT_SUPPORT_PRESENCE);
  const [status, setStatus] = useState<EffectiveHumanSupportStatus | null>(null);
  const c = COPY[lang] || COPY.fr;
  const locale = LOCALE_BY_LANG[lang] || "fr-FR";

  useEffect(() => {
    let active = true;
    const fetchPresence = async () => {
      try {
        const res = await fetch("/api/support/status", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as SupportPresenceConfig;
        if (active) setPresence(json);
      } catch {
        // Fallback to scheduled hours on transient network error
      }
    };
    fetchPresence();
    const pollId = window.setInterval(fetchPresence, 60_000);
    return () => {
      active = false;
      window.clearInterval(pollId);
    };
  }, []);

  useEffect(() => {
    const compute = () => {
      setStatus(resolveEffectiveSupportStatus(presence, new Date(), getUserTimeZone(), locale));
    };
    compute();
    const id = window.setInterval(compute, 30_000);
    return () => window.clearInterval(id);
  }, [presence, locale]);

  const badgeLabel = (() => {
    if (!status) return "";
    if (status.effectiveState === "online") {
      return c.onlineBadge;
    }
    if (status.effectiveState === "returning_soon") return c.returningSoonBadge;
    return c.awayBadge;
  })();

  const isGreen = status?.effectiveState === "online";
  const isAway = status?.effectiveState === "offline";

  const statusTextClass = isGreen
    ? "text-emerald-300/90"
    : isAway
      ? "text-rose-300/90"
      : "text-amber-300/90";

  const dotClass = isGreen
    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
    : isAway
      ? "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.55)]"
      : "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.55)]";

  const etaLine = (() => {
    if (!status || status.effectiveState === "online") return "";
    if (status.effectiveState === "returning_soon") {
      return c.returningSoonText;
    }
    if (status.returnTimeLabel && status.minutesUntilReturn !== null) {
      return c.backAt(status.returnTimeLabel, formatCountdown(status.minutesUntilReturn));
    }
    return "";
  })();

  const localizedCustomMessage =
    status && status.effectiveState !== "online"
      ? status.customMessageTranslations?.[lang] || status.customMessage
      : null;

  const reasonLabel =
    status?.reason && status.effectiveState !== "online"
      ? c.reasons[status.reason]
      : null;

  const awayDetail = (() => {
    if (!status || status.effectiveState === "online") return "";
    const parts: string[] = [];
    if (localizedCustomMessage) {
      parts.push(localizedCustomMessage);
    } else if (reasonLabel) {
      parts.push(reasonLabel);
    }
    if (etaLine) parts.push(etaLine);
    return parts.join(" · ") || c.awayNoEtaText;
  })();

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#040a18]/70 px-3.5 py-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          {status ? (
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
          ) : (
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-white/20" />
          )}
          <span className="truncate font-medium text-white/90">{c.humanLabel}</span>
          {status && (
            <span className={`shrink-0 text-[10.5px] font-medium ${statusTextClass}`}>
              {badgeLabel}
            </span>
          )}
        </div>
        {status && !isGreen && (
          <span className="truncate text-[10.5px] text-[#8e9bb5]">{awayDetail}</span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 backdrop-blur-xl sm:px-4">
      <div className="flex w-full items-center justify-center gap-3 sm:gap-5">
        {/* ApazPlayer Assistant — always online */}
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] sm:text-xs">
          <img
            src="/apaz-bird.svg"
            alt=""
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 object-contain"
          />
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
          />
          <span className="truncate font-medium text-white/90">{c.aiLabel}</span>
          <span className="shrink-0 text-[10.5px] text-[#8e9bb5] tabular-nums sm:text-[11px]">
            {c.aiStatus}
          </span>
        </div>

        <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-white/[0.12]" />

        {/* Human Support */}
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] sm:text-xs">
          {status ? (
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
            />
          ) : (
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-white/20"
            />
          )}
          <span className="truncate font-medium text-white/90">{c.humanLabel}</span>
          {status && (
            <span className={`shrink-0 text-[10.5px] font-medium sm:text-[11px] ${statusTextClass}`}>
              {badgeLabel}
            </span>
          )}
        </div>
      </div>

      {status && !isGreen && (
        <p className="max-w-full truncate text-center text-[10.5px] text-[#8e9bb5] sm:text-[11px]">
          {awayDetail}
        </p>
      )}
    </div>
  );
}

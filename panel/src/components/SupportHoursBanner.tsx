"use client";

import React, { useEffect, useState } from "react";
import { Clock, Headphones, Sparkles } from "lucide-react";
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
};

const COPY: Record<PanelLang, HoursCopy> = {
  fr: {
    aiLabel: "Assistant IA",
    aiStatus: "Disponible 24h/24 · 7j/7",
    humanLabel: "Support humain",
    openBadge: "Ouvert",
    onlineBadge: "En ligne",
    closedBadge: "Fermé",
    awayBadge: "Absent",
    returningSoonBadge: "Retour imminent",
    closesIn: (t, cd) => `Ferme à ${t} (dans ${cd})`,
    opensIn: (t, cd) => `Ouvre à ${t} (dans ${cd})`,
    backAt: (t, cd) => `Retour prévu à ${t} (dans ${cd})`,
    returningSoonText: "Retour prévu sous peu",
    awayNoEtaText: "Momentanément indisponible",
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
    aiLabel: "AI Assistant",
    aiStatus: "Available 24/7",
    humanLabel: "Human support",
    openBadge: "Open",
    onlineBadge: "Online",
    closedBadge: "Closed",
    awayBadge: "Away",
    returningSoonBadge: "Back soon",
    closesIn: (t, cd) => `Closes at ${t} (in ${cd})`,
    opensIn: (t, cd) => `Opens at ${t} (in ${cd})`,
    backAt: (t, cd) => `Expected back at ${t} (in ${cd})`,
    returningSoonText: "Expected back shortly",
    awayNoEtaText: "Temporarily unavailable",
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
    aiLabel: "Asistente IA",
    aiStatus: "Disponible 24/7",
    humanLabel: "Soporte humano",
    openBadge: "Abierto",
    onlineBadge: "En línea",
    closedBadge: "Cerrado",
    awayBadge: "Ausente",
    returningSoonBadge: "Vuelve pronto",
    closesIn: (t, cd) => `Cierra a las ${t} (en ${cd})`,
    opensIn: (t, cd) => `Abre a las ${t} (en ${cd})`,
    backAt: (t, cd) => `Regresa a las ${t} (en ${cd})`,
    returningSoonText: "Regreso en breve",
    awayNoEtaText: "Temporalmente no disponible",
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
    aiLabel: "Assistente IA",
    aiStatus: "Disponível 24/7",
    humanLabel: "Suporte humano",
    openBadge: "Aberto",
    onlineBadge: "Online",
    closedBadge: "Fechado",
    awayBadge: "Ausente",
    returningSoonBadge: "De volta em breve",
    closesIn: (t, cd) => `Fecha às ${t} (em ${cd})`,
    opensIn: (t, cd) => `Abre às ${t} (em ${cd})`,
    backAt: (t, cd) => `Retorno às ${t} (em ${cd})`,
    returningSoonText: "Retorno em breve",
    awayNoEtaText: "Temporariamente indisponível",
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
    aiLabel: "المساعد الذكي",
    aiStatus: "متاح 24/7",
    humanLabel: "الدعم البشري",
    openBadge: "متاح",
    onlineBadge: "متصل",
    closedBadge: "مغلق",
    awayBadge: "غير متاح",
    returningSoonBadge: "يعود قريبًا",
    closesIn: (t, cd) => `يغلق عند ${t} (خلال ${cd})`,
    opensIn: (t, cd) => `يفتح عند ${t} (خلال ${cd})`,
    backAt: (t, cd) => `العودة المتوقعة ${t} (خلال ${cd})`,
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
    aiLabel: "AIアシスタント",
    aiStatus: "24時間年中無休",
    humanLabel: "有人サポート",
    openBadge: "受付中",
    onlineBadge: "オンライン",
    closedBadge: "時間外",
    awayBadge: "離席中",
    returningSoonBadge: "まもなく復帰",
    closesIn: (t, cd) => `${t} 終了（あと ${cd}）`,
    opensIn: (t, cd) => `${t} 開始（あと ${cd}）`,
    backAt: (t, cd) => `${t} ごろ復帰予定（あと ${cd}）`,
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
    aiLabel: "AI 助手",
    aiStatus: "24/7 全天候在线",
    humanLabel: "人工客服",
    openBadge: "在线",
    onlineBadge: "在线",
    closedBadge: "休息中",
    awayBadge: "暂离",
    returningSoonBadge: "即将回来",
    closesIn: (t, cd) => `${t} 结束（还有 ${cd}）`,
    opensIn: (t, cd) => `${t} 开启（还有 ${cd}）`,
    backAt: (t, cd) => `预计 ${t} 回来（还有 ${cd}）`,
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
    aiLabel: "ИИ-ассистент",
    aiStatus: "Доступен 24/7",
    humanLabel: "Поддержка (операторы)",
    openBadge: "Открыто",
    onlineBadge: "В сети",
    closedBadge: "Закрыто",
    awayBadge: "Отошёл",
    returningSoonBadge: "Скоро вернётся",
    closesIn: (t, cd) => `Закроется в ${t} (через ${cd})`,
    opensIn: (t, cd) => `Откроется в ${t} (через ${cd})`,
    backAt: (t, cd) => `Вернётся около ${t} (через ${cd})`,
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
    aiLabel: "KI-Assistent",
    aiStatus: "Rund um die Uhr verfügbar",
    humanLabel: "Menschlicher Support",
    openBadge: "Geöffnet",
    onlineBadge: "Online",
    closedBadge: "Geschlossen",
    awayBadge: "Abwesend",
    returningSoonBadge: "Gleich zurück",
    closesIn: (t, cd) => `Schließt um ${t} (in ${cd})`,
    opensIn: (t, cd) => `Öffnet um ${t} (in ${cd})`,
    backAt: (t, cd) => `Zurück um ${t} (in ${cd})`,
    returningSoonText: "Voraussichtlich gleich zurück",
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
    aiLabel: "Assistente IA",
    aiStatus: "Disponibile 24/7",
    humanLabel: "Supporto umano",
    openBadge: "Aperto",
    onlineBadge: "Online",
    closedBadge: "Chiuso",
    awayBadge: "Assente",
    returningSoonBadge: "Torna presto",
    closesIn: (t, cd) => `Chiude alle ${t} (tra ${cd})`,
    opensIn: (t, cd) => `Apre alle ${t} (tra ${cd})`,
    backAt: (t, cd) => `Rientro previsto alle ${t} (tra ${cd})`,
    returningSoonText: "Rientro previsto a breve",
    awayNoEtaText: "Temporaneamente non disponibile",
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
    aiLabel: "AI-assistent",
    aiStatus: "24/7 beschikbaar",
    humanLabel: "Menselijke support",
    openBadge: "Open",
    onlineBadge: "Online",
    closedBadge: "Gesloten",
    awayBadge: "Afwezig",
    returningSoonBadge: "Zo terug",
    closesIn: (t, cd) => `Sluit om ${t} (over ${cd})`,
    opensIn: (t, cd) => `Opent om ${t} (over ${cd})`,
    backAt: (t, cd) => `Terug rond ${t} (over ${cd})`,
    returningSoonText: "Binnenkort terug",
    awayNoEtaText: "Tijdelijk niet beschikbaar",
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
    const id = window.setInterval(compute, 60_000);
    return () => window.clearInterval(id);
  }, [presence, locale]);

  const badgeLabel = (() => {
    if (!status) return "";
    if (status.effectiveState === "online") {
      return status.isManualOverride ? c.onlineBadge : c.openBadge;
    }
    if (status.effectiveState === "returning_soon") return c.returningSoonBadge;
    if (status.effectiveState === "offline") return c.awayBadge;
    return c.closedBadge;
  })();

  const isGreen = status?.effectiveState === "online";
  const isAmber =
    status?.effectiveState === "returning_soon" || status?.effectiveState === "closed_schedule";
  const isAway = status?.effectiveState === "offline";

  const badgeClass = isGreen
    ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-200"
    : isAway
      ? "border-rose-400/35 bg-rose-400/15 text-rose-200"
      : "border-amber-400/35 bg-amber-400/15 text-amber-200";

  const dotClass = isGreen
    ? "animate-pulse bg-emerald-400"
    : isAway
      ? "bg-rose-400"
      : status?.effectiveState === "returning_soon"
        ? "animate-pulse bg-amber-400"
        : "bg-amber-400";

  const secondaryLine = (() => {
    if (!status) return "";
    if (status.effectiveState === "online") {
      return status.isManualOverride && !status.scheduleIsOpen
        ? `${c.onlineBadge}`
        : c.closesIn(status.nextChangeTimeLabel, formatCountdown(status.minutesUntilChange));
    }
    if (status.effectiveState === "returning_soon") {
      return c.returningSoonText;
    }
    if (status.effectiveState === "offline") {
      if (status.returnTimeLabel && status.minutesUntilReturn !== null) {
        return c.backAt(status.returnTimeLabel, formatCountdown(status.minutesUntilReturn));
      }
      return c.awayNoEtaText;
    }
    return c.opensIn(status.nextChangeTimeLabel, formatCountdown(status.minutesUntilChange));
  })();

  const reasonLabel =
    status?.reason && status.effectiveState !== "online"
      ? c.reasons[status.reason]
      : null;

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#040a18]/70 px-3.5 py-2 text-[11px]">
        <div className="flex min-w-0 items-center gap-1.5">
          <Headphones className="h-3.5 w-3.5 shrink-0 text-[#9db4d2]" />
          <span className="truncate font-medium text-white/90">{c.humanLabel}</span>
          {status ? (
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
              {badgeLabel}
            </span>
          ) : (
            <span className="h-3.5 w-12 animate-pulse rounded-full bg-white/10" />
          )}
        </div>
        {status && (
          <span className="truncate text-[10.5px] text-[#9db4d2]">
            {reasonLabel ? `${reasonLabel} · ` : ""}
            {secondaryLine}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-3 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4">
      {/* AI Assistant */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#7dede5]/30 bg-[#7dede5]/10 text-[#7dede5]">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <span className="truncate">{c.aiLabel}</span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dede5] shadow-[0_0_8px_#7dede5]" />
          </div>
          <p className="truncate text-[11px] text-[#9db4d2]">{c.aiStatus}</p>
        </div>
      </div>

      {/* Divider */}
      <div className="hidden h-8 w-px shrink-0 bg-white/[0.09] sm:block" />

      {/* Human Support */}
      <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:justify-end">
        <span
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
            isGreen
              ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
              : isAway
                ? "border-rose-400/35 bg-rose-400/10 text-rose-300"
                : isAmber
                  ? "border-amber-400/35 bg-amber-400/10 text-amber-300"
                  : "border-white/12 bg-white/[0.05] text-[#8e9bb5]"
          }`}
        >
          <Headphones className="h-4 w-4" />
        </span>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-white">{c.humanLabel}</span>
            {status ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                {badgeLabel}
              </span>
            ) : (
              <span className="h-4 w-12 animate-pulse rounded-full bg-white/10" />
            )}
            {reasonLabel && (
              <span className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] text-[#c5d9e8]">
                {reasonLabel}
              </span>
            )}
          </div>

          {status ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#c5d9e8]">
              <span className="inline-flex items-center gap-1 font-medium text-white/95">
                <Clock className="h-3 w-3 shrink-0 text-[#8e9bb5]" />
                {status.openTimeLabel} – {status.closeTimeLabel}
                <span className="text-[#8e9bb5]">
                  ({c.everyDay} · {c.localTimeNote}
                  {status.timeZoneShort ? ` ${status.timeZoneShort}` : ""})
                </span>
              </span>
              <span className={isAway || isAmber ? "font-medium text-amber-200" : "text-[#8e9bb5]"}>
                · {secondaryLine}
              </span>
              {!isGreen && (
                <span className="w-full text-[10.5px] text-amber-200/80 sm:w-auto">
                  — {c.closedHint}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-1 h-3 w-44 animate-pulse rounded bg-white/10" />
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  HelpCircle,
  Laptop,
  LifeBuoy,
  MessageSquareText,
  Monitor,
  QrCode,
  Sparkles,
  Tv,
} from "lucide-react";
import {
  CLIENT_GUIDES,
  RESELLER_COPY,
  RESELLER_LANG_OPTIONS,
  RESELLER_TROUBLESHOOTING,
  type ClientGuideCard,
  type ResellerLang,
} from "@/lib/reseller-i18n";

const CARD_ICON: Record<ClientGuideCard["id"], React.ComponentType<{ className?: string }>> = {
  android: Tv,
  ps5: Gamepad2,
  windows: Monitor,
  mac: Laptop,
  portal: QrCode,
  welcome: Sparkles,
};

const CARD_ACCENT: Record<ClientGuideCard["id"], string> = {
  android: "text-[#7dede5] bg-[#7dede5]/10 border-[#7dede5]/20",
  ps5: "text-indigo-300 bg-indigo-500/10 border-indigo-400/20",
  windows: "text-sky-300 bg-sky-500/10 border-sky-400/20",
  mac: "text-purple-300 bg-purple-500/10 border-purple-400/20",
  portal: "text-emerald-300 bg-emerald-500/10 border-emerald-400/20",
  welcome: "text-amber-300 bg-amber-500/10 border-amber-400/20",
};

const CARD_BG_IMAGE: Partial<Record<ClientGuideCard["id"], string>> = {
  android: "/reseller/kit/android-tv.jpg",
  ps5: "/reseller/kit/ps5.jpg",
  windows: "/reseller/kit/windows-pc.jpg",
  mac: "/reseller/kit/macos-linux.jpg",
  portal: "/reseller/kit/qr-portal.jpg",
};

export function ResellerClientKit({ uiLang }: { uiLang: ResellerLang }) {
  const [clientLang, setClientLang] = useState<ResellerLang>(uiLang);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);

  const t = RESELLER_COPY[uiLang];
  const guides = CLIENT_GUIDES[clientLang].filter((guide) => guide.id !== "welcome");
  const faqs = RESELLER_TROUBLESHOOTING[uiLang];
  const isClientRtl = clientLang === "ar";

  async function copyText(text: string, key: string, kind: "msg" | "link") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    if (kind === "msg") {
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 2000);
    } else {
      setCopiedLinkId(key);
      window.setTimeout(() => setCopiedLinkId((cur) => (cur === key ? null : cur)), 2000);
    }
  }

  return (
    <section className="space-y-6">
      {/* Header + client message language selector */}
      <div className="flex flex-col justify-between gap-4 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:flex-row sm:items-center sm:p-7">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-3 py-1 text-[10px] font-semibold tracking-wider text-[#7dede5]">
            <MessageSquareText className="h-3 w-3" />
            <span>{t.kitEyebrow}</span>
          </div>
          <h2 className="mt-3 text-lg font-semibold tracking-tight text-white sm:text-xl">
            {t.kitTitle}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5] sm:text-[13px]">
            {t.kitSubtitle}
          </p>
        </div>

        <div className="shrink-0">
          <span className="mb-2 block text-[11px] font-medium text-[#8e9bb5]">
            {t.kitClientLangLabel}
          </span>
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.08] bg-black/30 p-1">
            {RESELLER_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setClientLang(opt.code)}
                title={opt.label}
                className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  clientLang === opt.code
                    ? "bg-white text-[#060911]"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {opt.short}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Guide cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((guide) => {
          const Icon = CARD_ICON[guide.id];
          const accent = CARD_ACCENT[guide.id];
          const isMsgCopied = copiedId === guide.id;
          const isLinkCopied = copiedLinkId === guide.id;
          const bgImage = CARD_BG_IMAGE[guide.id];
          return (
            <article
              key={guide.id}
              dir={isClientRtl ? "rtl" : "ltr"}
              className="group relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-white/[0.10] bg-[#070d1a] p-5 backdrop-blur-2xl transition duration-300 hover:border-white/20 sm:p-6"
            >
              {bgImage && (
                <>
                  <img
                    src={bgImage}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right-top opacity-45 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-55"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#060b16]/90 via-[#070d1a]/75 to-[#050a14]/55"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050912]/95 via-[#070d1a]/55 to-transparent"
                  />
                </>
              )}
              <div className="relative">
                <div className="flex items-start justify-between gap-3">
                  <div className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-md ${accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[#d7e3f4] backdrop-blur-md">
                    {guide.tag}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-semibold tracking-tight text-white">
                  {guide.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#b2c3da]">
                  {guide.summary}
                </p>

                <ul className="mt-4 space-y-1.5 text-xs text-[#d7e3f4]">
                  {guide.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/[0.12] text-[10px] font-semibold text-white">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ul>

                <pre
                  dir={isClientRtl ? "rtl" : "ltr"}
                  className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/[0.09] bg-black/55 p-3.5 font-sans text-[11px] leading-relaxed text-[#e2ebf7] backdrop-blur-md"
                >
                  {guide.message}
                </pre>
              </div>

              <div className="relative mt-4 flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyText(guide.message, guide.id, "msg")}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-semibold transition active:scale-[0.99] ${
                    isMsgCopied
                      ? "bg-emerald-400 text-[#04140d]"
                      : "bg-white text-[#060911] hover:bg-white/90"
                  }`}
                >
                  {isMsgCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.kitCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>{t.kitCopyMessage}</span>
                    </>
                  )}
                </button>

                {guide.linkUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => copyText(guide.linkUrl!, guide.id, "link")}
                      title={guide.linkLabel || guide.linkUrl}
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-[#d7e3f4] transition hover:bg-white/[0.1]"
                    >
                      {isLinkCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{isLinkCopied ? t.kitCopied : t.kitCopyLink}</span>
                    </button>
                    <a
                      href={guide.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-2xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-xs font-medium text-[#9db0c9] transition hover:bg-white/[0.1] hover:text-white"
                      title={t.kitOpenLink}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Troubleshooting */}
      <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
              <LifeBuoy className="h-4.5 w-4.5 text-[#7dede5]" />
              <span>{t.kitChecklistTitle}</span>
            </h3>
            <p className="mt-1 text-xs text-[#8e9bb5]">{t.kitChecklistSub}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-medium text-[#c5d9e8]">
            <HelpCircle className="h-3 w-3" />
            {t.kitTipBadge}
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {faqs.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-white/[0.07] bg-black/25 p-4"
            >
              <div className="text-xs font-semibold text-white">{item.q}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9db0c9]">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

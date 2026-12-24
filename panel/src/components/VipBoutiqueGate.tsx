"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();

function FunkyAvatarIcon({ id, className = "h-7 w-7" }: { id: string; className?: string }) {
  switch (id) {
    case "fox":
      // Warm friendly stylized fox
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M8 10l8 7-6 3z" fill="#ea580c" />
          <path d="M32 10l-8 7 6 3z" fill="#ea580c" />
          <path d="M9.5 12.5l4.8 4.2-3.4 2z" fill="#fed7aa" />
          <path d="M30.5 12.5l-4.8 4.2 3.4 2z" fill="#fed7aa" />
          <path d="M8 19c0-5.2 5.4-8.5 12-8.5s12 3.3 12 8.5c0 7.2-7.5 13-12 13s-12-5.8-12-13z" fill="#f97316" />
          <path d="M8.5 21.5c2.6-1.8 6.4-2.2 11.5-2.2s8.9.4 11.5 2.2C29.7 27.6 24.3 32 20 32s-9.7-4.4-11.5-10.5z" fill="#fff7ed" />
          <circle cx="14.8" cy="19.8" r="1.9" fill="#0f172a" />
          <circle cx="25.2" cy="19.8" r="1.9" fill="#0f172a" />
          <circle cx="14.3" cy="19.2" r="0.6" fill="#ffffff" />
          <circle cx="24.7" cy="19.2" r="0.6" fill="#ffffff" />
          <ellipse cx="20" cy="24.8" rx="2.6" ry="1.9" fill="#1e293b" />
          <path d="M18.2 27.4c1 .9 2.6.9 3.6 0" stroke="#1e293b" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "cat":
      // Cute sleek cat
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M10 10l6.5 5.5-7 3z" fill="#c4b5fd" />
          <path d="M30 10l-6.5 5.5 7 3z" fill="#c4b5fd" />
          <path d="M11.2 12.2l4 3.4-4 1.8z" fill="#f5d0fe" />
          <path d="M28.8 12.2l-4 3.4 4 1.8z" fill="#f5d0fe" />
          <ellipse cx="20" cy="22.5" rx="11.5" ry="9.8" fill="#e9d5ff" />
          <circle cx="15.2" cy="21" r="2.1" fill="#1e1b4b" />
          <circle cx="24.8" cy="21" r="2.1" fill="#1e1b4b" />
          <circle cx="14.6" cy="20.3" r="0.7" fill="#ffffff" />
          <circle cx="24.2" cy="20.3" r="0.7" fill="#ffffff" />
          <path d="M18.2 24.4h3.6L20 26.5z" fill="#f472b6" />
          <path d="M17.2 27.4c.8.8 1.9.8 2.8-.2.9 1 2 1 2.8.2" stroke="#4c1d95" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          <path d="M7.5 23.2h4.2M7.8 25.8h3.8M32.5 23.2h-4.2M32.2 25.8h-3.8" stroke="#a78bfa" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
    case "panda":
      // Friendly universal panda
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="11.2" cy="12.2" r="4.8" fill="#1e293b" />
          <circle cx="28.8" cy="12.2" r="4.8" fill="#1e293b" />
          <ellipse cx="20" cy="22.2" rx="11.8" ry="10.2" fill="#f8fafc" />
          <ellipse cx="14.6" cy="21.4" rx="3.4" ry="4" transform="rotate(-14 14.6 21.4)" fill="#1e293b" />
          <ellipse cx="25.4" cy="21.4" rx="3.4" ry="4" transform="rotate(14 25.4 21.4)" fill="#1e293b" />
          <circle cx="15" cy="20.8" r="1.5" fill="#ffffff" />
          <circle cx="25" cy="20.8" r="1.5" fill="#ffffff" />
          <circle cx="15.2" cy="20.9" r="0.7" fill="#0f172a" />
          <circle cx="24.8" cy="20.9" r="0.7" fill="#0f172a" />
          <ellipse cx="20" cy="25.2" rx="2.3" ry="1.6" fill="#0f172a" />
          <path d="M17.8 28c1.1 1 3.3 1 4.4 0" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          <ellipse cx="10.8" cy="25.8" rx="1.9" ry="1.1" fill="#fda4af" opacity="0.65" />
          <ellipse cx="29.2" cy="25.8" rx="1.9" ry="1.1" fill="#fda4af" opacity="0.65" />
        </svg>
      );
    case "owl":
      // Wise friendly night owl
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M10.5 11.5l5 3.5-2.5 5z" fill="#4f46e5" />
          <path d="M29.5 11.5l-5 3.5 2.5 5z" fill="#4f46e5" />
          <ellipse cx="20" cy="22" rx="11" ry="11" fill="#6366f1" />
          <ellipse cx="20" cy="25.5" rx="7.6" ry="6.2" fill="#e0e7ff" />
          <circle cx="15" cy="19.5" r="4.5" fill="#ffffff" />
          <circle cx="25" cy="19.5" r="4.5" fill="#ffffff" />
          <circle cx="15.4" cy="19.8" r="2.2" fill="#0f172a" />
          <circle cx="24.6" cy="19.8" r="2.2" fill="#0f172a" />
          <circle cx="14.7" cy="19" r="0.8" fill="#ffffff" />
          <circle cx="23.9" cy="19" r="0.8" fill="#ffffff" />
          <path d="M17.6 22.8h4.8L20 26.8z" fill="#f59e0b" />
        </svg>
      );
    case "lion":
      // Warm golden lion (VIP king)
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="20" cy="20.5" r="13.5" fill="#d97706" />
          <circle cx="20" cy="20.5" r="12" fill="#f59e0b" />
          <circle cx="12.5" cy="14" r="3" fill="#fde68a" />
          <circle cx="27.5" cy="14" r="3" fill="#fde68a" />
          <ellipse cx="20" cy="22" rx="8.8" ry="8.2" fill="#fef3c7" />
          <circle cx="16.2" cy="20.2" r="1.7" fill="#1e293b" />
          <circle cx="23.8" cy="20.2" r="1.7" fill="#1e293b" />
          <circle cx="15.7" cy="19.6" r="0.6" fill="#ffffff" />
          <circle cx="23.3" cy="19.6" r="0.6" fill="#ffffff" />
          <path d="M17.8 23.6h4.4L20 26z" fill="#92400e" />
          <path d="M17.5 27.2c1.2 1 3.8 1 5 0" stroke="#78350f" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "wolf":
      // Cool sleek husky / wolf
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <path d="M9 10l7.5 6.5-6.5 3.5z" fill="#475569" />
          <path d="M31 10l-7.5 6.5 6.5 3.5z" fill="#475569" />
          <path d="M10.5 12.2l4.2 3.8-3.2 1.8z" fill="#cbd5e1" />
          <path d="M29.5 12.2l-4.2 3.8 3.2 1.8z" fill="#cbd5e1" />
          <path d="M8.5 20c0-5.4 5.2-9 11.5-9s11.5 3.6 11.5 9c0 6.8-6.6 12-11.5 12S8.5 26.8 8.5 20z" fill="#64748b" />
          <path d="M11 21.5c0-3.2 3-5.2 6-5.2 1.4 0 2.3.7 3 1.8.7-1.1 1.6-1.8 3-1.8 3 0 6 2 6 5.2 0 5.3-4.6 9.8-9 9.8s-9-4.5-9-9.8z" fill="#f1f5f9" />
          <circle cx="15.3" cy="20.4" r="2" fill="#0ea5e9" />
          <circle cx="24.7" cy="20.4" r="2" fill="#0ea5e9" />
          <circle cx="15.3" cy="20.4" r="1" fill="#0f172a" />
          <circle cx="24.7" cy="20.4" r="1" fill="#0f172a" />
          <ellipse cx="20" cy="25.2" rx="2.5" ry="1.8" fill="#0f172a" />
          <path d="M18.2 28c1 .8 2.6.8 3.6 0" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "koala":
      // Friendly calm koala
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <circle cx="9.8" cy="17.5" r="5.6" fill="#94a3b8" />
          <circle cx="30.2" cy="17.5" r="5.6" fill="#94a3b8" />
          <circle cx="9.8" cy="17.5" r="3.1" fill="#e2e8f0" />
          <circle cx="30.2" cy="17.5" r="3.1" fill="#e2e8f0" />
          <ellipse cx="20" cy="22" rx="10.8" ry="9.8" fill="#cbd5e1" />
          <circle cx="14.6" cy="20.4" r="1.8" fill="#0f172a" />
          <circle cx="25.4" cy="20.4" r="1.8" fill="#0f172a" />
          <circle cx="14.1" cy="19.8" r="0.6" fill="#ffffff" />
          <circle cx="24.9" cy="19.8" r="0.6" fill="#ffffff" />
          <ellipse cx="20" cy="24.4" rx="3.4" ry="4.2" fill="#334155" />
          <ellipse cx="19.2" cy="22.8" rx="1.1" ry="1.5" fill="#64748b" opacity="0.55" />
        </svg>
      );
    case "bird":
    default:
      // ApazPlayer signature friendly blue bird
      return (
        <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
          <ellipse cx="20" cy="22.5" rx="11.2" ry="10" fill="#38bdf8" />
          <path d="M12.5 14c2.4-4 7-6 11-5.2-1.8 1.5-2.6 2.8-2.8 4.4 2.1-.6 3.7-.3 4.8.5-2.6 1.5-6.6 2.4-13 .3z" fill="#0ea5e9" />
          <ellipse cx="20" cy="26" rx="7.6" ry="5.5" fill="#e0f2fe" />
          <circle cx="15.2" cy="20.2" r="2.2" fill="#0f172a" />
          <circle cx="24.8" cy="20.2" r="2.2" fill="#0f172a" />
          <circle cx="14.6" cy="19.5" r="0.8" fill="#ffffff" />
          <circle cx="24.2" cy="19.5" r="0.8" fill="#ffffff" />
          <path d="M17.2 22.8h5.6L20 26.8z" fill="#fbbf24" />
        </svg>
      );
  }
}

export const VIP_AVATAR_PRESETS = [
  { id: "fox", label: "Fox", bg: "from-orange-400/30 to-amber-700/25 border-orange-300/40" },
  { id: "cat", label: "Cat", bg: "from-violet-400/30 to-purple-700/25 border-violet-300/40" },
  { id: "panda", label: "Panda", bg: "from-emerald-400/25 to-slate-700/30 border-emerald-300/40" },
  { id: "owl", label: "Owl", bg: "from-indigo-400/30 to-blue-800/30 border-indigo-300/40" },
  { id: "lion", label: "Lion", bg: "from-amber-400/30 to-yellow-700/25 border-amber-300/45" },
  { id: "wolf", label: "Wolf", bg: "from-sky-400/25 to-slate-700/35 border-sky-300/40" },
  { id: "koala", label: "Koala", bg: "from-teal-400/25 to-slate-700/30 border-teal-300/40" },
  { id: "bird", label: "Apaz", bg: "from-cyan-400/30 to-sky-700/25 border-cyan-300/45" },
] as const;

export function VipAvatarBadge({
  avatar,
  size = "sm",
}: {
  avatar: string | null | undefined;
  size?: "sm" | "md";
}) {
  const dim = size === "md" ? "h-10 w-10" : "h-7 w-7";
  const iconDim = size === "md" ? "h-7 w-7" : "h-5 w-5";
  if (avatar && avatar.startsWith("data:image/")) {
    return (
      <img
        src={avatar}
        alt="Avatar"
        className={`${dim} shrink-0 rounded-full border border-amber-300/50 object-cover shadow-sm`}
      />
    );
  }
  const preset =
    VIP_AVATAR_PRESETS.find((p) => p.id === avatar) || VIP_AVATAR_PRESETS[0];
  return (
    <span
      className={`${dim} inline-flex shrink-0 items-center justify-center rounded-full border bg-gradient-to-br ${preset.bg} shadow-sm`}
      aria-hidden="true"
    >
      <FunkyAvatarIcon id={preset.id} className={iconDim} />
    </span>
  );
}

interface GateCopy {
  badge: string;
  title: string;
  sub: string;
  captchaLabel: string;
  captchaLoading: string;
  submitBtn: string;
  submitting: string;
  cancelBtn: string;
  errCaptcha: string;
  errGeneric: string;
}

const COPY: Record<PanelLang, GateCopy> = {
  fr: {
    badge: "CLUB PRIVÉ",
    title: "Choisissez votre avatar",
    sub: "1 clic pour débloquer vos Passes VIP.",
    captchaLabel: "Vérification rapide",
    captchaLoading: "Vérification…",
    submitBtn: "Débloquer mes Passes VIP",
    submitting: "Ouverture…",
    cancelBtn: "Fermer",
    errCaptcha: "Validez la vérification anti-robot.",
    errGeneric: "Impossible de débloquer l'accès VIP.",
  },
  en: {
    badge: "PRIVATE CLUB",
    title: "Pick your avatar",
    sub: "1 tap to unlock your VIP Passes.",
    captchaLabel: "Quick check",
    captchaLoading: "Verifying…",
    submitBtn: "Unlock my VIP Passes",
    submitting: "Opening…",
    cancelBtn: "Close",
    errCaptcha: "Complete the anti-bot check.",
    errGeneric: "Unable to unlock VIP access.",
  },
  es: {
    badge: "CLUB PRIVADO",
    title: "Elige tu avatar",
    sub: "1 clic para desbloquear tus Pases VIP.",
    captchaLabel: "Verificación rápida",
    captchaLoading: "Verificando…",
    submitBtn: "Desbloquear mis Pases VIP",
    submitting: "Abriendo…",
    cancelBtn: "Cerrar",
    errCaptcha: "Completa la verificación anti-bot.",
    errGeneric: "No se pudo desbloquear el acceso VIP.",
  },
  pt: {
    badge: "CLUBE PRIVADO",
    title: "Escolha o seu avatar",
    sub: "1 clique para desbloquear os seus Passes VIP.",
    captchaLabel: "Verificação rápida",
    captchaLoading: "A verificar…",
    submitBtn: "Desbloquear Passes VIP",
    submitting: "A abrir…",
    cancelBtn: "Fechar",
    errCaptcha: "Conclua a verificação anti-bot.",
    errGeneric: "Não foi possível desbloquear o acesso VIP.",
  },
  ar: {
    badge: "نادي خاص",
    title: "اختر شخصيتك",
    sub: "نقرة واحدة لفتح باقات VIP.",
    captchaLabel: "تحقق سريع",
    captchaLoading: "جاري التحقق…",
    submitBtn: "فتح باقات VIP",
    submitting: "جاري الفتح…",
    cancelBtn: "إغلاق",
    errCaptcha: "أكمل التحقق ضد الروبوتات.",
    errGeneric: "تعذر فتح باقات VIP.",
  },
  ja: {
    badge: "プライベートクラブ",
    title: "アバターを選択",
    sub: "1タップでVIPパスを解除。",
    captchaLabel: "クイック確認",
    captchaLoading: "確認中…",
    submitBtn: "VIPパスを解除",
    submitting: "開いています…",
    cancelBtn: "閉じる",
    errCaptcha: "ボット対策チェックを完了してください。",
    errGeneric: "VIPアクセスを解除できません。",
  },
  zh: {
    badge: "私密俱乐部",
    title: "选择你的头像",
    sub: "一键解锁 VIP 通行证。",
    captchaLabel: "安全验证",
    captchaLoading: "验证中…",
    submitBtn: "解锁 VIP 通行证",
    submitting: "开启中…",
    cancelBtn: "关闭",
    errCaptcha: "请完成人机验证。",
    errGeneric: "无法解锁 VIP 权限。",
  },
  ru: {
    badge: "ЗАКРЫТЫЙ КЛУБ",
    title: "Выберите аватар",
    sub: "1 клик — и VIP-пропуска открыты.",
    captchaLabel: "Быстрая проверка",
    captchaLoading: "Проверка…",
    submitBtn: "Открыть VIP-пропуска",
    submitting: "Открываем…",
    cancelBtn: "Закрыть",
    errCaptcha: "Пройдите проверку от ботов.",
    errGeneric: "Не удалось открыть VIP-доступ.",
  },
  de: {
    badge: "PRIVATCLUB",
    title: "Wähle deinen Avatar",
    sub: "1 Klick zum Freischalten deiner VIP-Pässe.",
    captchaLabel: "Kurzer Check",
    captchaLoading: "Prüfung…",
    submitBtn: "VIP-Pässe freischalten",
    submitting: "Wird geöffnet…",
    cancelBtn: "Schließen",
    errCaptcha: "Bitte Anti-Bot-Prüfung abschließen.",
    errGeneric: "VIP-Zugang konnte nicht geöffnet werden.",
  },
  it: {
    badge: "CLUB PRIVATO",
    title: "Scegli il tuo avatar",
    sub: "1 clic per sbloccare i tuoi Pass VIP.",
    captchaLabel: "Controllo rapido",
    captchaLoading: "Verifica…",
    submitBtn: "Sblocca i Pass VIP",
    submitting: "Apertura…",
    cancelBtn: "Chiudi",
    errCaptcha: "Completa la verifica anti-bot.",
    errGeneric: "Impossibile sbloccare l'accesso VIP.",
  },
  nl: {
    badge: "PRIVÉCLUB",
    title: "Kies je avatar",
    sub: "1 klik om je VIP-passen te ontgrendelen.",
    captchaLabel: "Snelle check",
    captchaLoading: "Controleren…",
    submitBtn: "VIP-passen ontgrendelen",
    submitting: "Openen…",
    cancelBtn: "Sluiten",
    errCaptcha: "Voltooi de anti-bot controle.",
    errGeneric: "Kan VIP-toegang niet ontgrendelen.",
  },
};

export function VipBoutiqueGate({
  lang,
  defaultName,
  defaultEmail,
  defaultPhone,
  onUnlocked,
  onCancel,
}: {
  lang: PanelLang;
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  onUnlocked: (saved: {
    name: string;
    email: string;
    phone: string | null;
    avatar: string;
  }) => void;
  onCancel: () => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const defaultAvatar = "fox";
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  const resetTurnstile = useCallback(() => {
    setCaptchaToken("");
    if (window.turnstile && widgetIdRef.current) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) {
      setTurnstileReady(true);
      return;
    }
    if (window.turnstile) {
      setTurnstileReady(true);
      return;
    }
    const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (existing) {
      const check = window.setInterval(() => {
        if (window.turnstile) {
          setTurnstileReady(true);
          window.clearInterval(check);
        }
      }, 150);
      return () => window.clearInterval(check);
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => setTurnstileReady(true);
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileReady) return;
    const container = containerRef.current;
    if (!container || !window.turnstile || widgetIdRef.current) return;

    const widgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "dark",
      callback: (token: string) => {
        setCaptchaToken(token);
        setError(null);
      },
      "expired-callback": () => setCaptchaToken(""),
      "error-callback": () => setCaptchaToken(""),
    });
    widgetIdRef.current = widgetId;

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
      widgetIdRef.current = null;
    };
  }, [turnstileReady]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError(c.errCaptcha);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/boutique-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: defaultName?.trim() || undefined,
          avatar: defaultAvatar,
          email: defaultEmail?.trim() || undefined,
          phone: defaultPhone?.trim() || undefined,
          captcha_token: captchaToken || "dev-bypass",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || c.errGeneric);
        resetTurnstile();
        return;
      }
      onUnlocked({
        name: defaultName?.trim() || "",
        email: defaultEmail?.trim() || "",
        phone: defaultPhone?.trim() || null,
        avatar: defaultAvatar,
      });
    } catch {
      setError(c.errGeneric);
      resetTurnstile();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-amber-300/30 bg-gradient-to-br from-amber-300/[0.08] via-[#070f1d]/92 to-[#060911]/95 p-5 shadow-[0_24px_60px_-24px_rgba(251,191,36,0.35)] backdrop-blur-2xl sm:p-7">
      <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-amber-400/15 blur-3xl" />

      <button
        type="button"
        onClick={onCancel}
        aria-label={c.cancelBtn}
        className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="relative text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-0.5 text-[10px] font-bold tracking-[0.14em] text-amber-200">
          <Sparkles className="h-3 w-3" />
          <span>{c.badge}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="relative mt-5 flex flex-col items-center space-y-5">
        {/* Cloudflare Turnstile anti-bot check */}
        {TURNSTILE_SITE_KEY && (
          <div className="flex flex-col items-center space-y-1">
            <div className="min-h-[65px]">
              {!turnstileReady && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs text-[#8e9bb5]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                  <span>{c.captchaLoading}</span>
                </div>
              )}
              <div ref={containerRef} />
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)}
          className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-200 to-amber-300 px-6 py-3.5 text-sm font-bold text-[#0a0d14] shadow-[0_10px_28px_-10px_rgba(251,191,36,0.45)] transition hover:scale-[1.01] hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          <span>{busy ? c.submitting : c.submitBtn}</span>
        </button>

        <p className="inline-flex items-center gap-1.5 text-[11px] text-[#6e7e99]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" />
          <span>{c.captchaLabel}</span>
        </p>
      </form>
    </div>
  );
}

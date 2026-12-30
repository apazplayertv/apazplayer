"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Download, Sparkles, X } from "lucide-react";
import { DOWNLOAD_URLS } from "@/components/AppDownloadsSection";
import type { MemberDeviceSummary } from "@/components/VipMemberHub";
import { formatAppVersionLabel, normalizeAppVersion } from "@/lib/app-version";
import type { PanelLang } from "@/lib/i18n";

interface VipUpdateModalProps {
  lang: PanelLang;
  device: MemberDeviceSummary | null | undefined;
}

type CopyPack = {
  badge: string;
  title: (platform: string) => string;
  body: string;
  ps5Hint: string;
  downloadBtn: (version: string) => string;
  laterBtn: string;
  closeAria: string;
  currentLabel: string;
  latestLabel: string;
};

const COPY: Record<PanelLang, CopyPack> = {
  fr: {
    badge: "Mise à jour disponible",
    title: (platform) => `Nouvelle version ${platform}`,
    body: "Votre application n'est plus à jour. Installez la dernière version pour profiter des dernières améliorations, corrections et d'une meilleure fluidité.",
    ps5Hint: "Disponible sur le Prospero Store ou en téléchargement direct sur apazplayer.com.",
    downloadBtn: (version) => `Télécharger ${version}`,
    laterBtn: "Plus tard",
    closeAria: "Fermer",
    currentLabel: "Installée",
    latestLabel: "Dernière",
  },
  en: {
    badge: "Update available",
    title: (platform) => `New ${platform} version`,
    body: "Your app is out of date. Install the latest version to get the newest features, fixes, and a smoother experience.",
    ps5Hint: "Available via Prospero Store or direct download on apazplayer.com.",
    downloadBtn: (version) => `Download ${version}`,
    laterBtn: "Later",
    closeAria: "Close",
    currentLabel: "Installed",
    latestLabel: "Latest",
  },
  es: {
    badge: "Actualización disponible",
    title: (platform) => `Nueva versión ${platform}`,
    body: "Tu aplicación está desactualizada. Instala la última versión para disfrutar de las mejoras, correcciones y mayor fluidez.",
    ps5Hint: "Disponible en Prospero Store o en descarga directa en apazplayer.com.",
    downloadBtn: (version) => `Descargar ${version}`,
    laterBtn: "Más tarde",
    closeAria: "Cerrar",
    currentLabel: "Instalada",
    latestLabel: "Última",
  },
  pt: {
    badge: "Atualização disponível",
    title: (platform) => `Nova versão ${platform}`,
    body: "Seu aplicativo está desatualizado. Instale a versão mais recente para aproveitar as melhorias, correções e mais fluidez.",
    ps5Hint: "Disponível na Prospero Store ou download direto em apazplayer.com.",
    downloadBtn: (version) => `Baixar ${version}`,
    laterBtn: "Mais tarde",
    closeAria: "Fechar",
    currentLabel: "Instalada",
    latestLabel: "Mais recente",
  },
  ar: {
    badge: "تحديث متاح",
    title: (platform) => `إصدار جديد لـ ${platform}`,
    body: "تطبيقك ليس على آخر إصدار. ثبّت أحدث نسخة للاستفادة من التحسينات والإصلاحات وأداء أكثر سلاسة.",
    ps5Hint: "متوفر عبر Prospero Store أو التحميل المباشر من apazplayer.com.",
    downloadBtn: (version) => `تحميل ${version}`,
    laterBtn: "لاحقاً",
    closeAria: "إغلاق",
    currentLabel: "الحالي",
    latestLabel: "الأحدث",
  },
  ja: {
    badge: "アップデート利用可能",
    title: (platform) => `新しい ${platform} バージョン`,
    body: "お使いのアプリは最新ではありません。最新バージョンをインストールして、改善・修正・快適な操作をご利用ください。",
    ps5Hint: "Prospero Store または apazplayer.com からダウンロードできます。",
    downloadBtn: (version) => `${version} をダウンロード`,
    laterBtn: "あとで",
    closeAria: "閉じる",
    currentLabel: "現在",
    latestLabel: "最新",
  },
  zh: {
    badge: "有可用更新",
    title: (platform) => `${platform} 新版本`,
    body: "您的应用不是最新版本。请安装最新版本以获得最新改进、修复和更流畅的体验。",
    ps5Hint: "可通过 Prospero Store 或访问 apazplayer.com 直接下载。",
    downloadBtn: (version) => `下载 ${version}`,
    laterBtn: "稍后再说",
    closeAria: "关闭",
    currentLabel: "当前版本",
    latestLabel: "最新版本",
  },
  ru: {
    badge: "Доступно обновление",
    title: (platform) => `Новая версия ${platform}`,
    body: "Ваше приложение устарело. Установите последнюю версию, чтобы получить улучшения, исправления и более плавную работу.",
    ps5Hint: "Доступно в Prospero Store или для прямой загрузки на apazplayer.com.",
    downloadBtn: (version) => `Скачать ${version}`,
    laterBtn: "Позже",
    closeAria: "Закрыть",
    currentLabel: "Установлена",
    latestLabel: "Новая",
  },
  de: {
    badge: "Update verfügbar",
    title: (platform) => `Neue ${platform}-Version`,
    body: "Deine App ist nicht mehr aktuell. Installiere die neueste Version für aktuelle Verbesserungen, Fehlerbehebungen und flüssigere Wiedergabe.",
    ps5Hint: "Verfügbar im Prospero Store oder direkt auf apazplayer.com.",
    downloadBtn: (version) => `${version} herunterladen`,
    laterBtn: "Später",
    closeAria: "Schließen",
    currentLabel: "Installiert",
    latestLabel: "Neu",
  },
  it: {
    badge: "Aggiornamento disponibile",
    title: (platform) => `Nuova versione ${platform}`,
    body: "La tua app non è aggiornata. Installa l'ultima versione per ottenere miglioramenti, correzioni e maggiore fluidità.",
    ps5Hint: "Disponibile su Prospero Store o in download diretto su apazplayer.com.",
    downloadBtn: (version) => `Scarica ${version}`,
    laterBtn: "Più tardi",
    closeAria: "Chiudi",
    currentLabel: "Installata",
    latestLabel: "Ultima",
  },
  nl: {
    badge: "Update beschikbaar",
    title: (platform) => `Nieuwe ${platform}-versie`,
    body: "Je app is verouderd. Installeer de nieuwste versie voor de laatste verbeteringen, fixes en een soepelere ervaring.",
    ps5Hint: "Beschikbaar via Prospero Store of directe download op apazplayer.com.",
    downloadBtn: (version) => `${version} downloaden`,
    laterBtn: "Later",
    closeAria: "Sluiten",
    currentLabel: "Geïnstalleerd",
    latestLabel: "Nieuwste",
  },
  pl: {
    badge: "Dostępna aktualizacja",
    title: (platform) => `Nowa wersja ${platform}`,
    body: "Twoja aplikacja jest nieaktualna. Zainstaluj najnowszą wersję, aby korzystać z ulepszeń, poprawek i płynniejszego działania.",
    ps5Hint: "Dostępne w Prospero Store lub bezpośrednio na apazplayer.com.",
    downloadBtn: (version) => `Pobierz ${version}`,
    laterBtn: "Później",
    closeAria: "Zamknij",
    currentLabel: "Zainstalowana",
    latestLabel: "Najnowsza",
  },
  tr: {
    badge: "Güncelleme mevcut",
    title: (platform) => `Yeni ${platform} sürümü`,
    body: "Uygulamanız güncel değil. En son iyileştirmelerden, düzeltmelerden ve daha akıcı deneyimden yararlanmak için son sürümü yükleyin.",
    ps5Hint: "Prospero Store üzerinden veya apazplayer.com adresinden indirilebilir.",
    downloadBtn: (version) => `${version} indir`,
    laterBtn: "Daha sonra",
    closeAria: "Kapat",
    currentLabel: "Yüklü",
    latestLabel: "Güncel",
  },
};

function getPlatformMeta(platformRaw: string): { label: string; url: string; isPs5: boolean } {
  const key = String(platformRaw || "").trim().toLowerCase();
  if (key === "ps5") {
    return { label: "PS5", url: DOWNLOAD_URLS.ps5, isPs5: true };
  }
  if (key === "windows") {
    return { label: "Windows", url: DOWNLOAD_URLS.windows, isPs5: false };
  }
  if (key === "android_tv") {
    return { label: "Android TV", url: DOWNLOAD_URLS.android, isPs5: false };
  }
  if (key === "android") {
    return { label: "Android", url: DOWNLOAD_URLS.android, isPs5: false };
  }
  if (key === "macos" || key === "mac") {
    return { label: "macOS", url: DOWNLOAD_URLS.mac, isPs5: false };
  }
  if (key === "linux") {
    return { label: "Linux", url: DOWNLOAD_URLS.linux, isPs5: false };
  }
  return { label: "ApazPlayer", url: "https://apazplayer.com", isPs5: false };
}

export function VipUpdateModal({ lang, device }: VipUpdateModalProps) {
  const [open, setOpen] = useState(false);

  const latestRaw = normalizeAppVersion(device?.latest_version);
  const currentLabel = formatAppVersionLabel(device?.app_version);
  const latestLabel = formatAppVersionLabel(latestRaw);
  const storageKey =
    device?.id && latestRaw ? `apaz_vip_update_dismissed:${device.id}:${latestRaw}` : null;

  useEffect(() => {
    if (!device?.update_available || !latestRaw || !storageKey) {
      setOpen(false);
      return;
    }
    try {
      const dismissed = window.localStorage.getItem(storageKey);
      if (dismissed === "1") {
        setOpen(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => setOpen(true), 450);
    return () => window.clearTimeout(timer);
  }, [device?.update_available, latestRaw, storageKey]);

  const dismiss = () => {
    setOpen(false);
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
  };

  if (!open || !device || !latestLabel) return null;

  const t = COPY[lang] || COPY.en;
  const meta = getPlatformMeta(device.platform);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#02050d]/60 p-4 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vip-update-modal-title"
      onClick={dismiss}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-amber-300/20 bg-gradient-to-b from-[#0b1730]/95 via-[#071022]/95 to-[#050b18]/98 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_0_1px_rgba(125,237,229,0.06)] backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle ambient glows */}
        <div className="pointer-events-none absolute -top-20 -right-16 h-44 w-44 rounded-full bg-amber-300/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-44 w-44 rounded-full bg-[#7dede5]/10 blur-3xl" />

        <button
          type="button"
          onClick={dismiss}
          aria-label={t.closeAria}
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#9fb0cc] transition hover:bg-white/[0.1] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-300/[0.10] px-2.5 py-1 text-[11px] font-medium text-amber-200">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>{t.badge}</span>
          </div>

          <h2
            id="vip-update-modal-title"
            className="mt-3 text-lg font-semibold tracking-tight text-white sm:text-xl"
          >
            {t.title(meta.label)}
          </h2>

          {/* Version pill matching VipActivationTab style */}
          <div className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs">
            {currentLabel && (
              <>
                <div className="flex items-center gap-1.5 text-[#9fb0cc]">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300/80" />
                  <span className="text-[11px] opacity-80">{t.currentLabel}</span>
                  <span className="font-mono font-medium text-white/80">{currentLabel}</span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-white/35" />
              </>
            )}
            <div className="flex items-center gap-1.5 text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="text-[11px] opacity-80">{t.latestLabel}</span>
              <span className="font-mono font-semibold text-emerald-100">{latestLabel}</span>
            </div>
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-[#b7c5dd]">{t.body}</p>

          {meta.isPs5 && (
            <p className="mt-2.5 rounded-xl border border-[#7dede5]/15 bg-[#7dede5]/[0.05] px-3 py-2 text-[11.5px] leading-snug text-[#a6e6e2]">
              {t.ps5Hint}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex h-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] px-4 text-xs font-medium text-[#b7c5dd] transition hover:bg-white/[0.09] hover:text-white"
            >
              {t.laterBtn}
            </button>
            <a
              href={meta.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={dismiss}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-amber-200/35 bg-gradient-to-r from-amber-300/90 to-[#7dede5]/90 px-5 text-xs font-semibold text-[#041020] shadow-[0_6px_24px_rgba(251,191,36,0.22)] transition hover:brightness-105"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.downloadBtn(latestLabel)}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

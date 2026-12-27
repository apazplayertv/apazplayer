"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, PlusSquare, Share, Smartphone, X } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "apaz_vip_pwa_dismissed_v1";

const COPY: Record<
  PanelLang,
  {
    title: string;
    subtitle: string;
    installBtn: string;
    installedLabel: string;
    iosStep1: string;
    iosStep2: string;
    androidFallback: string;
    copyCodeHint: string;
    copied: string;
    close: string;
  }
> = {
  fr: {
    title: "Installer l'app ApazPlayer",
    subtitle: "Accédez directement à votre espace VIP depuis votre écran d'accueil.",
    installBtn: "Installer",
    installedLabel: "Application installée !",
    iosStep1: "Touchez le bouton Partager en bas de Safari",
    iosStep2: "Puis sélectionnez « Sur l'écran d'accueil »",
    androidFallback: "Ouvrez le menu ⋮ de votre navigateur puis touchez « Ajouter à l'écran d'accueil ».",
    copyCodeHint: "Copier mon code membre",
    copied: "Code copié !",
    close: "Fermer",
  },
  en: {
    title: "Install ApazPlayer App",
    subtitle: "Open your VIP Member Area in one tap from your home screen.",
    installBtn: "Install",
    installedLabel: "App installed!",
    iosStep1: "Tap the Share button at the bottom of Safari",
    iosStep2: "Then choose “Add to Home Screen”",
    androidFallback: "Open your browser menu ⋮ and tap “Add to Home screen”.",
    copyCodeHint: "Copy my member code",
    copied: "Code copied!",
    close: "Dismiss",
  },
  es: {
    title: "Instalar la app ApazPlayer",
    subtitle: "Accede a tu espacio VIP en un toque desde tu pantalla de inicio.",
    installBtn: "Instalar",
    installedLabel: "¡App instalada!",
    iosStep1: "Toca el botón Compartir en la parte inferior de Safari",
    iosStep2: "Luego elige «Añadir a pantalla de inicio»",
    androidFallback: "Abre el menú ⋮ de tu navegador y toca «Añadir a pantalla de inicio».",
    copyCodeHint: "Copiar mi código de miembro",
    copied: "¡Código copiado!",
    close: "Cerrar",
  },
  pt: {
    title: "Instalar o app ApazPlayer",
    subtitle: "Acesse seu espaço VIP em um toque direto da sua tela inicial.",
    installBtn: "Instalar",
    installedLabel: "App instalado!",
    iosStep1: "Toque no botão Compartilhar na barra inferior do Safari",
    iosStep2: "Depois escolha “Adicionar à Tela de Início”",
    androidFallback: "Abra o menu ⋮ do navegador e toque em “Adicionar à tela inicial”.",
    copyCodeHint: "Copiar meu código de membro",
    copied: "Código copiado!",
    close: "Fechar",
  },
  ar: {
    title: "تثبيت تطبيق ApazPlayer",
    subtitle: "افتح مساحة VIP الخاصة بك بنقرة واحدة من الشاشة الرئيسية.",
    installBtn: "تثبيت",
    installedLabel: "تم تثبيت التطبيق!",
    iosStep1: "اضغط على زر المشاركة أسفل متصفح Safari",
    iosStep2: "ثم اختر «إضافة إلى الشاشة الرئيسية»",
    androidFallback: "افتح قائمة المتصفح ⋮ ثم اختر «إضافة إلى الشاشة الرئيسية».",
    copyCodeHint: "نسخ رمز العضوية",
    copied: "تم النسخ!",
    close: "إغلاق",
  },
  ja: {
    title: "ApazPlayer アプリを追加",
    subtitle: "ホーム画面からワンタップでVIP会員スペースを開けます。",
    installBtn: "追加する",
    installedLabel: "インストール完了！",
    iosStep1: "Safari下部の「共有」ボタンをタップ",
    iosStep2: "「ホーム画面に追加」を選択してください",
    androidFallback: "ブラウザのメニュー ⋮ から「ホーム画面に追加」を選択してください。",
    copyCodeHint: "会員コードをコピー",
    copied: "コピーしました！",
    close: "閉じる",
  },
  zh: {
    title: "安装 ApazPlayer 应用",
    subtitle: "从主屏幕一键直达您的 VIP 会员专区。",
    installBtn: "安装",
    installedLabel: "应用已安装！",
    iosStep1: "轻点 Safari 底部的“分享”按钮",
    iosStep2: "然后选择“添加到主屏幕”",
    androidFallback: "打开浏览器菜单 ⋮，然后点击“添加到主屏幕”。",
    copyCodeHint: "复制我的会员码",
    copied: "已复制会员码！",
    close: "关闭",
  },
  ru: {
    title: "Установить приложение ApazPlayer",
    subtitle: "Открывайте VIP-кабинет в одно касание с главного экрана.",
    installBtn: "Установить",
    installedLabel: "Приложение установлено!",
    iosStep1: "Нажмите кнопку «Поделиться» внизу Safari",
    iosStep2: "Затем выберите «На экран „Домой“»",
    androidFallback: "Откройте меню браузера ⋮ и нажмите «Добавить на главный экран».",
    copyCodeHint: "Скопировать код участника",
    copied: "Код скопирован!",
    close: "Закрыть",
  },
  de: {
    title: "ApazPlayer App installieren",
    subtitle: "Öffne deinen VIP-Mitgliederbereich mit einem Tipp von deinem Startbildschirm.",
    installBtn: "Installieren",
    installedLabel: "App installiert!",
    iosStep1: "Tippe auf die Teilen-Schaltfläche unten in Safari",
    iosStep2: "Wähle dann „Zum Home-Bildschirm hinzufügen“",
    androidFallback: "Öffne das Browser-Menü ⋮ und tippe auf „Zum Home-Bildschirm hinzufügen“.",
    copyCodeHint: "Kopiere meinen Mitgliedscode",
    copied: "Code kopiert!",
    close: "Schließen",
  },
  it: {
    title: "Installa l'app ApazPlayer",
    subtitle: "Apri la tua area membri VIP con un tocco dalla schermata principale.",
    installBtn: "Installa",
    installedLabel: "App installata!",
    iosStep1: "Tocca il pulsante Condividi in basso su Safari",
    iosStep2: "Poi scegli “Aggiungi alla schermata Home”",
    androidFallback: "Apri il menu del browser ⋮ e tocca “Aggiungi alla schermata Home”.",
    copyCodeHint: "Copia il mio codice membro",
    copied: "Codice copiato!",
    close: "Chiudi",
  },
  nl: {
    title: "Installeer de ApazPlayer App",
    subtitle: "Open je VIP-lidgebied met één tik vanaf je startscherm.",
    installBtn: "Installeren",
    installedLabel: "App geïnstalleerd!",
    iosStep1: "Tik op de Deel-knop onderaan Safari",
    iosStep2: "Kies vervolgens “Voeg toe aan startscherm”",
    androidFallback: "Open het browsermenu ⋮ en tik op “Voeg toe aan startscherm”.",
    copyCodeHint: "Kopieer mijn lidcode",
    copied: "Code gekopieerd!",
    close: "Sluiten",
  },
  pl: {
    title: "Zainstaluj aplikację ApazPlayer",
    subtitle: "Otwieraj Strefę VIP jednym kliknięciem z ekranu głównego.",
    installBtn: "Zainstaluj",
    installedLabel: "Aplikacja zainstalowana!",
    iosStep1: "Stuknij przycisk Udostępnij na dole Safari",
    iosStep2: "Następnie wybierz „Dodaj do ekranu początkowego”",
    androidFallback: "Otwórz menu przeglądarki ⋮ i stuknij „Dodaj do ekranu głównego”.",
    copyCodeHint: "Kopiuj mój kod członkowski",
    copied: "Kod skopiowany!",
    close: "Zamknij",
  },
  tr: {
    title: "ApazPlayer Uygulamasını Yükle",
    subtitle: "Ana ekranınızdan tek dokunuşla VIP Üye Alanınızı açın.",
    installBtn: "Yükle",
    installedLabel: "Uygulama yüklendi!",
    iosStep1: "Safari'nin altındaki Paylaş düğmesine dokunun",
    iosStep2: "Ardından “Ana Ekrana Ekle” seçeneğini seçin",
    androidFallback: "Tarayıcı menüsünü ⋮ açın ve “Ana ekrana ekle”ye dokunun.",
    copyCodeHint: "Üye kodumu kopyala",
    copied: "Kod kopyalandı!",
    close: "Kapat",
  },
};

export function VipInstallAppBanner({
  lang,
  memberCode,
}: {
  lang: PanelLang;
  memberCode?: string | null;
}) {
  const c = COPY[lang] || COPY.fr;
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register lightweight SW so Chrome/Android enables native 1-tap PWA install
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    // Hide if already running as installed standalone app
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // Hide if user previously dismissed
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore
    }

    const ua = window.navigator.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const mobileDevice = iosDevice || /Android|Mobile|Tablet/i.test(ua);

    setIsIos(iosDevice);
    if (mobileDevice) {
      setVisible(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      window.setTimeout(() => setVisible(false), 2600);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  async function handleInstallClick() {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setInstalled(true);
          window.setTimeout(() => setVisible(false), 2400);
        }
        setDeferredPrompt(null);
        return;
      } catch {
        // fallback to manual guide below
      }
    }
    setShowGuide((v) => !v);
  }

  async function handleCopyCode() {
    if (!memberCode) return;
    try {
      await navigator.clipboard.writeText(memberCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <div
      data-no-i18n
      className="relative overflow-hidden rounded-[22px] border border-white/[0.11] bg-white/[0.04] p-3.5 shadow-[0_18px_48px_-24px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:px-5 sm:py-4"
    >
      <div className="flex items-center gap-3">
        {/* App Icon squircle */}
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[13px] border border-white/15 bg-[#060c1a] shadow-[0_8px_24px_-8px_rgba(64,186,255,0.45)]">
          <img
            src="/icon-192.png"
            alt="ApazPlayer"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-white">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
            <span className="truncate">{installed ? c.installedLabel : c.title}</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-[#8e9bb5]">{c.subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!installed && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{c.installBtn}</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label={c.close}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable 2-step Apple-style install guide (iOS Safari or Android fallback) */}
      {showGuide && !installed && (
        <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3 text-xs text-[#d3e2f2]">
          {isIos ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#40baff]/15 text-[#7dede5]">
                  <Share className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong className="text-white">1.</strong> {c.iosStep1}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#40baff]/15 text-[#7dede5]">
                  <PlusSquare className="h-3.5 w-3.5" />
                </span>
                <span>
                  <strong className="text-white">2.</strong> {c.iosStep2}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed text-[#b6c5dc]">{c.androidFallback}</p>
          )}

          {memberCode && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2">
              <span className="mac-mono text-[11px] font-semibold text-amber-200">
                {memberCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-white/[0.12]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-300" />
                    {c.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    {c.copyCodeHint}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Gamepad2,
  Laptop,
  Monitor,
  Share2,
  Smartphone,
  Terminal,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { trackVipEvent } from "@/lib/vip-analytics";

export const DOWNLOADER_CODE = "8012916";
export const DOWNLOADER_AFTV_URL = `https://aftv.news/${DOWNLOADER_CODE}`;
export const APK_SHORT_URL = "https://apazplayer.com/apk";

export const DOWNLOAD_URLS = {
  android: "https://apazplayer.com/api/download?target=android",
  windows: "https://apazplayer.com/api/download?target=windows",
  windowsPortable: "https://apazplayer.com/api/download?target=windows-portable",
  mac: "https://apazplayer.com/api/download?target=mac",
  macZip: "https://apazplayer.com/api/download?target=mac-zip",
  linux: "https://apazplayer.com/api/download?target=linux",
  linuxAppImage: "https://apazplayer.com/api/download?target=linux-appimage",
  ps5: "https://apazplayer.com/api/download?target=ps5",
} as const;

type CopyPack = {
  badge: string;
  title: string;
  subtitle: string;
  resellerSubtitle: string;
  downloaderBadge: string;
  downloaderTitle: string;
  downloaderDesc: string;
  downloaderOrFull: string;
  copyCode: string;
  copied: string;
  copyClientMsg: string;
  copiedClientMsg: string;
  copyLink: string;
  copiedLink: string;
  androidTitle: string;
  androidSub: string;
  androidBtn: string;
  windowsTitle: string;
  windowsSub: string;
  windowsBtn: string;
  windowsPortable: string;
  ps5Title: string;
  ps5Sub: string;
  ps5Btn: string;
  autoLatest: string;
  openBtn: string;
  closeBtn: string;
  clientShareMessage: string;
};

const COPY: Record<PanelLang, CopyPack> = {
  fr: {
    badge: "APPLICATIONS OFFICIELLES",
    title: "Télécharger ApazPlayer",
    subtitle:
      "Installez toujours la dernière version officielle sur votre TV, PC ou console en un clic.",
    resellerSubtitle:
      "Téléchargez la dernière version officielle ou copiez les liens et le code Downloader à envoyer à vos clients.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Code Downloader",
    downloaderDesc:
      "Installez d'abord l'application orange Downloader sur votre TV ou box Android, puis saisissez le code ci-contre (ou le lien complet aftv.news/8012916 si le code ne passe pas).",
    downloaderOrFull: "ou lien complet",
    copyCode: "Copier le code",
    copied: "Copié !",
    copyClientMsg: "Copier le message client",
    copiedClientMsg: "Message copié !",
    copyLink: "Copier le lien",
    copiedLink: "Lien copié",
    androidTitle: "Android & Android TV",
    androidSub: "APK officiel signé · Android TV, Google TV, Fire TV, Shield, mobile & tablette.",
    androidBtn: "Télécharger l'APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Installateur officiel avec mises à jour simples.",
    windowsBtn: "Télécharger (Setup .exe)",
    windowsPortable: "Version portable (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "PS5 compatible (Homebrew) · Archive officielle prête à installer.",
    ps5Btn: "Télécharger (.zip)",
    autoLatest: "Toujours la dernière version",
    openBtn: "Ouvrir",
    closeBtn: "Réduire",
    clientShareMessage: [
      "📺 Installer ApazPlayer (dernière version officielle) :",
      `• Android TV / Firestick / Google TV : Installez l'app Downloader puis tapez le code ${DOWNLOADER_CODE} (ou le lien complet ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows : ${DOWNLOAD_URLS.windows}`,
      `• macOS (Apple Silicon M1–M4) : ${DOWNLOAD_URLS.mac}`,
      `• PlayStation 5 (Homebrew) : ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  en: {
    badge: "OFFICIAL APPS",
    title: "Download ApazPlayer",
    subtitle:
      "Always get the latest official release for your TV, PC, or console in one click.",
    resellerSubtitle:
      "Download the latest official build or copy direct links and the Downloader code to share with your customers.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader Code",
    downloaderDesc:
      "First install the orange Downloader app on your Firestick or Android TV, then enter the code (or the full link aftv.news/8012916 if the short code doesn't work).",
    downloaderOrFull: "or full link",
    copyCode: "Copy code",
    copied: "Copied!",
    copyClientMsg: "Copy customer message",
    copiedClientMsg: "Message copied!",
    copyLink: "Copy link",
    copiedLink: "Link copied",
    androidTitle: "Android & Android TV",
    androidSub: "Official signed APK · Android TV, Google TV, Fire TV, Shield, phones & tablets.",
    androidBtn: "Download APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Official installer with effortless setup.",
    windowsBtn: "Download (Setup .exe)",
    windowsPortable: "Portable version (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Compatible PS5 (Homebrew) · Official release package.",
    ps5Btn: "Download (.zip)",
    autoLatest: "Always latest release",
    openBtn: "Open",
    closeBtn: "Collapse",
    clientShareMessage: [
      "📺 Install ApazPlayer (latest official release):",
      `• Android TV / Firestick / Google TV: Open Downloader and enter code ${DOWNLOADER_CODE} (or full link ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• macOS (Apple Silicon M1–M4): ${DOWNLOAD_URLS.mac}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  es: {
    badge: "APPS OFICIALES",
    title: "Descargar ApazPlayer",
    subtitle:
      "Instala siempre la última versión oficial en tu TV, PC o consola en un clic.",
    resellerSubtitle:
      "Descarga la última versión oficial o copia los enlaces y el código Downloader para tus clientes.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Código Downloader",
    downloaderDesc:
      "Instala primero la app naranja Downloader en tu TV o Firestick e introduce el código (o el enlace completo aftv.news/8012916 si el código no funciona).",
    downloaderOrFull: "o enlace completo",
    copyCode: "Copiar código",
    copied: "¡Copiado!",
    copyClientMsg: "Copiar mensaje cliente",
    copiedClientMsg: "¡Mensaje copiado!",
    copyLink: "Copiar enlace",
    copiedLink: "Enlace copiado",
    androidTitle: "Android & Android TV",
    androidSub: "APK oficial firmado · Android TV, Google TV, Fire TV, Shield, móvil y tablet.",
    androidBtn: "Descargar APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Instalador oficial.",
    windowsBtn: "Descargar (Setup .exe)",
    windowsPortable: "Versión portátil (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "PS5 compatible (Homebrew) · Paquete oficial.",
    ps5Btn: "Descargar (.zip)",
    autoLatest: "Siempre última versión",
    openBtn: "Abrir",
    closeBtn: "Contraer",
    clientShareMessage: [
      "📺 Instalar ApazPlayer (última versión oficial):",
      `• Android TV / Firestick / Google TV: Abre Downloader e introduce el código ${DOWNLOADER_CODE} (o ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  pt: {
    badge: "APPS OFICIAIS",
    title: "Baixar ApazPlayer",
    subtitle:
      "Instale sempre a versão oficial mais recente na sua TV, PC ou console em um clique.",
    resellerSubtitle:
      "Baixe a versão oficial mais recente ou copie os links e o código Downloader para enviar aos clientes.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Código Downloader",
    downloaderDesc:
      "Instale primeiro o app laranja Downloader na sua Android TV ou Firestick e digite o código (ou o link completo aftv.news/8012916 se o código não funcionar).",
    downloaderOrFull: "ou link completo",
    copyCode: "Copiar código",
    copied: "Copiado!",
    copyClientMsg: "Copiar mensagem cliente",
    copiedClientMsg: "Mensagem copiada!",
    copyLink: "Copiar link",
    copiedLink: "Link copiado",
    androidTitle: "Android & Android TV",
    androidSub: "APK oficial assinado · Android TV, Google TV, Fire TV, Shield, celular e tablet.",
    androidBtn: "Baixar APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Instalador oficial.",
    windowsBtn: "Baixar (Setup .exe)",
    windowsPortable: "Versão portátil (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "PS5 compatível (Homebrew) · Pacote oficial.",
    ps5Btn: "Baixar (.zip)",
    autoLatest: "Sempre a versão mais recente",
    openBtn: "Abrir",
    closeBtn: "Recolher",
    clientShareMessage: [
      "📺 Instalar ApazPlayer (última versão oficial):",
      `• Android TV / Firestick / Google TV: Abra o Downloader e digite o código ${DOWNLOADER_CODE} (ou ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  ar: {
    badge: "التطبيقات الرسمية",
    title: "تحميل ApazPlayer",
    subtitle: "احصل دائمًا على أحدث إصدار رسمي للتلفاز أو الكمبيوتر أو PS5 بنقرة واحدة.",
    resellerSubtitle:
      "حمّل أحدث إصدار رسمي أو انسخ الروابط ورمز Downloader لإرسالها لعملائك.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "رمز Downloader",
    downloaderDesc:
      "قم أولاً بتثبيت تطبيق Downloader البرتقالي على التلفاز أو Firestick ثم أدخل الرمز (أو الرابط الكامل aftv.news/8012916 إذا لم يعمل الرمز).",
    downloaderOrFull: "أو الرابط الكامل",
    copyCode: "نسخ الرمز",
    copied: "تم النسخ!",
    copyClientMsg: "نسخ رسالة للعميل",
    copiedClientMsg: "تم نسخ الرسالة!",
    copyLink: "نسخ الرابط",
    copiedLink: "تم النسخ",
    androidTitle: "Android & Android TV",
    androidSub: "ملف APK رسمي وموقّع لأجهزة Android TV وFire TV وGoogle TV والهواتف.",
    androidBtn: "تحميل APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · المثبّت الرسمي.",
    windowsBtn: "تحميل (Setup .exe)",
    windowsPortable: "النسخة المحمولة (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "PS5 المتوافقة (Homebrew) · الحزمة الرسمية.",
    ps5Btn: "تحميل (.zip)",
    autoLatest: "دائمًا أحدث إصدار",
    openBtn: "فتح",
    closeBtn: "طي",
    clientShareMessage: [
      "📺 تثبيت ApazPlayer (أحدث إصدار رسمي):",
      `• Android TV / Firestick: افتح Downloader وأدخل الرمز ${DOWNLOADER_CODE} (أو ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  ja: {
    badge: "公式アプリ",
    title: "ApazPlayer をダウンロード",
    subtitle: "TV・PC・コンソール向けの最新公式バージョンをワンクリックで入手できます。",
    resellerSubtitle:
      "最新公式ビルドのダウンロードや、お客様向けのリンク・Downloaderコードのコピーができます。",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader コード",
    downloaderDesc:
      "まず Android TV や Firestick にオレンジ色の Downloader アプリをインストールし、コード（または完全URL aftv.news/8012916）を入力してください。",
    downloaderOrFull: "または完全URL",
    copyCode: "コードをコピー",
    copied: "コピーしました！",
    copyClientMsg: "案内メッセージをコピー",
    copiedClientMsg: "コピーしました！",
    copyLink: "リンクをコピー",
    copiedLink: "コピー済み",
    androidTitle: "Android & Android TV",
    androidSub: "公式署名済み APK · Android TV, Google TV, Fire TV, Shield, スマホ・タブレット。",
    androidBtn: "APK をダウンロード",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · 公式インストーラー。",
    windowsBtn: "ダウンロード (Setup .exe)",
    windowsPortable: "ポータブル版 (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "対応 PS5 (Homebrew) · 公式パッケージ。",
    ps5Btn: "ダウンロード (.zip)",
    autoLatest: "常に最新版",
    openBtn: "開く",
    closeBtn: "閉じる",
    clientShareMessage: [
      "📺 ApazPlayer のインストール（最新公式版）:",
      `• Android TV / Firestick: Downloader を開いてコード ${DOWNLOADER_CODE} を入力（または ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL}）`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  zh: {
    badge: "官方应用",
    title: "下载 ApazPlayer",
    subtitle: "一键获取电视、电脑或主机的最新官方版本。",
    resellerSubtitle: "下载最新官方版本，或一键复制下载链接与 Downloader 代码发给客户。",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader 代码",
    downloaderDesc:
      "先在 Android TV 或 Firestick 上安装橙色 Downloader 应用，然后输入此代码（若代码无效可输入完整链接 aftv.news/8012916）。",
    downloaderOrFull: "或完整链接",
    copyCode: "复制代码",
    copied: "已复制！",
    copyClientMsg: "复制客户安装指南",
    copiedClientMsg: "已复制！",
    copyLink: "复制链接",
    copiedLink: "已复制",
    androidTitle: "Android & Android TV",
    androidSub: "官方签名 APK · 适用于 Android TV、Google TV、Fire TV、Shield 及手机平板。",
    androidBtn: "下载 APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · 官方安装程序。",
    windowsBtn: "下载 (Setup .exe)",
    windowsPortable: "便携版 (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "兼容 PS5 (Homebrew) · 官方安装包。",
    ps5Btn: "下载 (.zip)",
    autoLatest: "自动最新正式版",
    openBtn: "展开",
    closeBtn: "收起",
    clientShareMessage: [
      "📺 安装 ApazPlayer（最新官方版）：",
      `• Android TV / Firestick：打开 Downloader 输入代码 ${DOWNLOADER_CODE}（或 ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL}）`,
      `• Windows：${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew)：${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  ru: {
    badge: "ОФИЦИАЛЬНЫЕ ПРИЛОЖЕНИЯ",
    title: "Скачать ApazPlayer",
    subtitle: "Всегда последняя официальная версия для ТВ, ПК или консоли в один клик.",
    resellerSubtitle:
      "Скачайте последнюю версию или скопируйте ссылки и код Downloader для отправки клиентам.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Код Downloader",
    downloaderDesc:
      "Сначала установите оранжевое приложение Downloader на Android TV или Firestick, затем введите код (или полную ссылку aftv.news/8012916, если код не сработает).",
    downloaderOrFull: "или полная ссылка",
    copyCode: "Копировать код",
    copied: "Скопировано!",
    copyClientMsg: "Скопировать инструкцию клиенту",
    copiedClientMsg: "Скопировано!",
    copyLink: "Копировать ссылку",
    copiedLink: "Скопировано",
    androidTitle: "Android & Android TV",
    androidSub: "Официальный APK · Android TV, Google TV, Fire TV, Shield, смартфоны и планшеты.",
    androidBtn: "Скачать APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Официальный установщик.",
    windowsBtn: "Скачать (Setup .exe)",
    windowsPortable: "Портативная версия (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Совместимая PS5 (Homebrew) · Официальный пакет.",
    ps5Btn: "Скачать (.zip)",
    autoLatest: "Всегда последняя версия",
    openBtn: "Открыть",
    closeBtn: "Свернуть",
    clientShareMessage: [
      "📺 Установка ApazPlayer (последняя официальная версия):",
      `• Android TV / Firestick: Откройте Downloader и введите код ${DOWNLOADER_CODE} (или ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  de: {
    badge: "OFFIZIELLE APPS",
    title: "Lade ApazPlayer herunter",
    subtitle:
      "Erhalte immer die neueste offizielle Version für deinen Fernseher, PC oder Konsole mit einem Klick.",
    resellerSubtitle:
      "Lade die neueste offizielle Version herunter oder kopiere direkte Links und den Downloader-Code, um sie mit deinen Kunden zu teilen.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader-Code",
    downloaderDesc:
      "Installiere zuerst die orangefarbene Downloader-App auf deinem Firestick oder Android TV und gib den Code ein (oder den vollständigen Link aftv.news/8012916, falls der kurze Code nicht funktioniert).",
    downloaderOrFull: "oder vollständiger Link",
    copyCode: "Code kopieren",
    copied: "Kopiert!",
    copyClientMsg: "Kundenmeldung kopieren",
    copiedClientMsg: "Nachricht kopiert!",
    copyLink: "Link kopieren",
    copiedLink: "Link kopiert",
    androidTitle: "Android & Android TV",
    androidSub: "Offizielle signierte APK · Android TV, Google TV, Fire TV, Shield, Handys & Tablets.",
    androidBtn: "APK herunterladen",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-Bit) · Offizieller Installer mit mühelosem Setup.",
    windowsBtn: "Herunterladen (Setup .exe)",
    windowsPortable: "Portable Version (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Kompatible PS5 (Homebrew) · Offizielles Release-Paket.",
    ps5Btn: "Herunterladen (.zip)",
    autoLatest: "Immer die neueste Version",
    openBtn: "Öffnen",
    closeBtn: "Zusammenklappen",
    clientShareMessage: [
      "📺 Installiere ApazPlayer (neueste offizielle Version):",
      `• Android TV / Firestick / Google TV: Öffne Downloader und gib den Code ${DOWNLOADER_CODE} ein (oder vollständigen Link ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  it: {
    badge: "APP UFFICIALI",
    title: "Scarica ApazPlayer",
    subtitle:
      "Ottieni sempre l'ultima versione ufficiale per la tua TV, PC o console con un clic.",
    resellerSubtitle:
      "Scarica l'ultima versione ufficiale o copia i link diretti e il codice Downloader da condividere con i tuoi clienti.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Codice Downloader",
    downloaderDesc:
      "Prima installa l'app Downloader arancione sul tuo Firestick o Android TV, poi inserisci il codice (o il link completo aftv.news/8012916 se il codice breve non funziona).",
    downloaderOrFull: "o link completo",
    copyCode: "Copia codice",
    copied: "Copiato!",
    copyClientMsg: "Copia messaggio cliente",
    copiedClientMsg: "Messaggio copiato!",
    copyLink: "Copia link",
    copiedLink: "Link copiato",
    androidTitle: "Android & Android TV",
    androidSub: "APK ufficiale firmata · Android TV, Google TV, Fire TV, Shield, telefoni e tablet.",
    androidBtn: "Scarica APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Installer ufficiale con configurazione senza sforzo.",
    windowsBtn: "Scarica (Setup .exe)",
    windowsPortable: "Versione portatile (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "PS5 compatibile (Homebrew) · Pacchetto di rilascio ufficiale.",
    ps5Btn: "Scarica (.zip)",
    autoLatest: "Sempre l'ultima versione",
    openBtn: "Apri",
    closeBtn: "Riduci",
    clientShareMessage: [
      "📺 Installa ApazPlayer (ultima versione ufficiale):",
      `• Android TV / Firestick / Google TV: Apri Downloader e inserisci il codice ${DOWNLOADER_CODE} (o link completo ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  nl: {
    badge: "OFFICIËLE APPS",
    title: "Download ApazPlayer",
    subtitle:
      "Krijg altijd de nieuwste officiële versie voor je TV, PC of console met één klik.",
    resellerSubtitle:
      "Download de nieuwste officiële versie of kopieer directe links en de Downloader-code om met je klanten te delen.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader-code",
    downloaderDesc:
      "Installeer eerst de oranje Downloader-app op je Firestick of Android TV en voer de code in (of de volledige link aftv.news/8012916 als de korte code niet werkt).",
    downloaderOrFull: "of volledige link",
    copyCode: "Code kopiëren",
    copied: "Gekopieerd!",
    copyClientMsg: "Klantbericht kopiëren",
    copiedClientMsg: "Bericht gekopieerd!",
    copyLink: "Link kopiëren",
    copiedLink: "Link gekopieerd",
    androidTitle: "Android & Android TV",
    androidSub: "Officiële ondertekende APK · Android TV, Google TV, Fire TV, Shield, telefoons en tablets.",
    androidBtn: "APK downloaden",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Officiële installer met moeiteloze installatie.",
    windowsBtn: "Downloaden (Setup .exe)",
    windowsPortable: "Draagbare versie (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Compatibele PS5 (Homebrew) · Officiële releasepakket.",
    ps5Btn: "Downloaden (.zip)",
    autoLatest: "Altijd de nieuwste versie",
    openBtn: "Openen",
    closeBtn: "Samenvouwen",
    clientShareMessage: [
      "📺 Installeer ApazPlayer (laatste officiële versie):",
      `• Android TV / Firestick / Google TV: Open Downloader en voer de code ${DOWNLOADER_CODE} in (of volledige link ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  pl: {
    badge: "OFICJALNE APLIKACJE",
    title: "Pobierz ApazPlayer",
    subtitle: "Zawsze pobieraj najnowszą oficjalną wersję na TV, PC lub konsolę jednym kliknięciem.",
    resellerSubtitle:
      "Pobierz najnowszą oficjalną wersję lub skopiuj bezpośrednie linki i kod Downloader dla klientów.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Kod Downloader",
    downloaderDesc:
      "Najpierw zainstaluj pomarańczową aplikację Downloader na Firestick lub Android TV i wpisz kod (lub pełny link aftv.news/8012916).",
    downloaderOrFull: "lub pełny link",
    copyCode: "Kopiuj kod",
    copied: "Skopiowano!",
    copyClientMsg: "Kopiuj wiadomość dla klienta",
    copiedClientMsg: "Wiadomość skopiowana!",
    copyLink: "Kopiuj link",
    copiedLink: "Link skopiowany",
    androidTitle: "Android i Android TV",
    androidSub: "Oficjalny podpisany plik APK · Android TV, Google TV, Fire TV, Shield, telefony i tablety.",
    androidBtn: "Pobierz APK",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Oficjalny instalator.",
    windowsBtn: "Pobierz (Setup .exe)",
    windowsPortable: "Wersja przenośna (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Kompatybilne PS5 (Homebrew) · Oficjalna paczka.",
    ps5Btn: "Pobierz (.zip)",
    autoLatest: "Zawsze najnowsza wersja",
    openBtn: "Otwórz",
    closeBtn: "Zwiń",
    clientShareMessage: [
      "📺 Zainstaluj ApazPlayer (najnowsza oficjalna wersja):",
      `• Android TV / Firestick / Google TV: Otwórz Downloader i wpisz kod ${DOWNLOADER_CODE} (lub link ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
  tr: {
    badge: "RESMİ UYGULAMALAR",
    title: "ApazPlayer'ı İndir",
    subtitle: "TV, PC veya konsolunuz için en son resmi sürümü tek tıkla edinin.",
    resellerSubtitle:
      "En son resmi sürümü indirin veya müşterilerinizle paylaşmak için doğrudan bağlantıları ve Downloader kodunu kopyalayın.",
    downloaderBadge: "ANDROID TV · FIRESTICK · GOOGLE TV · SHIELD",
    downloaderTitle: "Downloader Kodu",
    downloaderDesc:
      "Önce Firestick veya Android TV'nize turuncu Downloader uygulamasını yükleyin ve kodu (veya aftv.news/8012916 bağlantısını) girin.",
    downloaderOrFull: "veya tam bağlantı",
    copyCode: "Kodu kopyala",
    copied: "Kopyalandı!",
    copyClientMsg: "Müşteri mesajını kopyala",
    copiedClientMsg: "Mesaj kopyalandı!",
    copyLink: "Bağlantıyı kopyala",
    copiedLink: "Bağlantı kopyalandı",
    androidTitle: "Android ve Android TV",
    androidSub: "Resmi imzalı APK · Android TV, Google TV, Fire TV, Shield, telefonlar ve tabletler.",
    androidBtn: "APK İndir",
    windowsTitle: "Windows",
    windowsSub: "Windows 10 / 11 (64-bit) · Resmi kurulum dosyası.",
    windowsBtn: "İndir (Setup .exe)",
    windowsPortable: "Taşınabilir sürüm (.exe)",
    ps5Title: "PlayStation 5",
    ps5Sub: "Uyumlu PS5 (Homebrew) · Resmi sürüm paketi.",
    ps5Btn: "İndir (.zip)",
    autoLatest: "Her zaman en son sürüm",
    openBtn: "Aç",
    closeBtn: "Daralt",
    clientShareMessage: [
      "📺 ApazPlayer'ı yükle (en son resmi sürüm):",
      `• Android TV / Firestick / Google TV: Downloader'ı açıp ${DOWNLOADER_CODE} kodunu girin (veya ${DOWNLOADER_AFTV_URL} / ${APK_SHORT_URL})`,
      `• Windows: ${DOWNLOAD_URLS.windows}`,
      `• PlayStation 5 (Homebrew): ${DOWNLOAD_URLS.ps5}`,
    ].join("\n"),
  },
};

function AndroidWatermark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      className="pointer-events-none absolute -bottom-5 -right-4 h-36 w-36 select-none text-emerald-300 opacity-[0.07] transition-opacity duration-300 group-hover:opacity-[0.12]"
      fill="currentColor"
    >
      <path d="M38.2 31.8 31 19.3a2.2 2.2 0 1 1 3.8-2.2l7.4 12.8a38.4 38.4 0 0 1 35.6 0l7.4-12.8a2.2 2.2 0 1 1 3.8 2.2l-7.2 12.5C94.7 39 103.5 52.3 104 68H16c.5-15.7 9.3-29 22.2-36.2ZM43 52a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm34 0a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z" />
      <rect x="16" y="74" width="88" height="32" rx="10" />
    </svg>
  );
}

function WindowsWatermark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className="pointer-events-none absolute -bottom-4 -right-3 h-32 w-32 select-none text-sky-300 opacity-[0.07] transition-opacity duration-300 group-hover:opacity-[0.12]"
      fill="currentColor"
    >
      <rect x="8" y="8" width="39" height="39" rx="4" />
      <rect x="53" y="8" width="39" height="39" rx="4" />
      <rect x="8" y="53" width="39" height="39" rx="4" />
      <rect x="53" y="53" width="39" height="39" rx="4" />
    </svg>
  );
}

function Ps5Watermark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 120"
      className="pointer-events-none absolute -bottom-4 -right-3 h-36 w-36 select-none text-indigo-300 opacity-[0.08] transition-opacity duration-300 group-hover:opacity-[0.13]"
      fill="currentColor"
    >
      {/* Sleek PS5 silhouette + DualSense */}
      <path d="M52 12c-5 24-9 58-9 96h12c0-33 3-65 8-90l-11-6Z" />
      <path d="M88 12c5 24 9 58 9 96H85c0-33-3-65-8-90l11-6Z" />
      <path d="M65 20h10v88H65z" opacity="0.65" />
      <path d="M22 76c2-11 9-17 19-17h6c4 0 7 2 9 4h-1c-4 1-7 4-8 8l-3 15c-1 6-6 10-12 10-7 0-12-6-10-14l0-6Zm96 0c-2-11-9-17-19-17h-6c-4 0-7 2-9 4h1c4 1 7 4 8 8l3 15c1 6 6 10 12 10 7 0 12-6 10-14l0-6Z" opacity="0.85" />
    </svg>
  );
}

function MacWatermark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className="pointer-events-none absolute -bottom-4 -right-3 h-32 w-32 select-none text-slate-300 opacity-[0.07] transition-opacity duration-300 group-hover:opacity-[0.12]"
      fill="currentColor"
    >
      <rect x="18" y="20" width="64" height="44" rx="5" fill="none" stroke="currentColor" strokeWidth="7" />
      <path d="M8 72h84l-6 8H14l-6-8Z" />
    </svg>
  );
}

function LinuxWatermark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className="pointer-events-none absolute -bottom-4 -right-3 h-32 w-32 select-none text-amber-300 opacity-[0.07] transition-opacity duration-300 group-hover:opacity-[0.12]"
      fill="none"
      stroke="currentColor"
      strokeWidth="8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M24 30 48 50 24 70" />
      <path d="M54 70h24" />
    </svg>
  );
}

export function AppDownloadsSection({
  lang = "fr",
  resellerMode = false,
  collapsible = false,
  defaultOpen = true,
  compactTrigger = false,
}: {
  lang?: PanelLang;
  resellerMode?: boolean;
  collapsible?: boolean;
  defaultOpen?: boolean;
  compactTrigger?: boolean;
}) {
  const c = COPY[lang] || COPY.fr;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [open, setOpen] = useState(!collapsible || defaultOpen);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (key === "downloader-code") {
        trackVipEvent({ event_name: "downloader_code_copy", category: "download", label: "downloader_code" });
      } else if (key === "aftv-url") {
        trackVipEvent({ event_name: "downloader_link_copy", category: "download", label: "aftv_url" });
      } else if (key === "client-msg") {
        trackVipEvent({ event_name: "share_message_copy", category: "download", label: "client_message" });
      } else if (key.startsWith("link-")) {
        trackVipEvent({ event_name: "downloader_link_copy", category: "download", label: key.replace("link-", "") });
      }
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      // Fallback ignored if clipboard is unavailable
    }
  }

  if (collapsible && !open) {
    if (compactTrigger) {
      return (
        <section id="apaz-downloads-section" className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              trackVipEvent({
                event_name: "downloads_section_open",
                category: "download",
                label: resellerMode ? "reseller_compact" : "vip_compact",
              });
            }}
            aria-expanded={false}
            aria-label={c.title}
            className="group inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-white/[0.03] px-4 py-2 text-xs font-medium text-[#d8e3f4] backdrop-blur-2xl transition duration-200 hover:border-white/22 hover:bg-white/[0.065] hover:text-white active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#7dede5] transition-transform duration-200 group-hover:translate-y-0.5" />
            <span>{c.title}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7e8ea8] transition duration-200 group-hover:text-white/90" />
          </button>
        </section>
      );
    }

    return (
      <section id="apaz-downloads-section">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            trackVipEvent({ event_name: "downloads_section_open", category: "download", label: resellerMode ? "reseller" : "vip" });
          }}
          aria-expanded={false}
          className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-[28px] border border-white/[0.09] bg-white/[0.03] px-5 py-4 text-left backdrop-blur-2xl transition hover:border-white/20 hover:bg-white/[0.05] sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-orange-400/35 bg-[#ea6a1f] shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/downloads/downloader-logo.png"
                alt="Downloader"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  {c.title}
                </h2>
                <span className="mac-mono rounded-full border border-orange-400/35 bg-orange-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-orange-200">
                  Downloader {DOWNLOADER_CODE}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-[#8e9bb5]">
                Android TV · Windows · macOS · Linux · PlayStation 5
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition group-hover:border-white/25 group-hover:bg-white/[0.12]">
            <span>{c.openBtn}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      id="apaz-downloads-section"
      className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-5 backdrop-blur-2xl sm:p-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-[#7dede5]">
              <Download className="h-3 w-3" />
              {c.badge}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10.5px] font-medium text-[#8e9bb5]">
              {c.autoLatest}
            </span>
          </div>
          <h2 className="mt-2.5 text-lg font-semibold tracking-tight text-white sm:text-xl">
            {c.title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#8e9bb5]">
            {resellerMode ? c.resellerSubtitle : c.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {resellerMode && (
            <button
              type="button"
              onClick={() => copyText("client-msg", c.clientShareMessage)}
              className="inline-flex items-center gap-2 rounded-2xl border border-[#7dede5]/35 bg-[#7dede5]/12 px-4 py-2.5 text-xs font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 active:scale-[0.98]"
            >
              {copiedKey === "client-msg" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedKey === "client-msg" ? c.copiedClientMsg : c.copyClientMsg}
              </span>
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-expanded={true}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
            >
              <span>{c.closeBtn}</span>
              <ChevronDown className="h-3.5 w-3.5 rotate-180 transition-transform" />
            </button>
          )}
        </div>
      </div>

      {/* Downloader Code Spotlight with official orange logo */}
      <div className="mt-5 rounded-2xl border border-orange-400/25 bg-gradient-to-r from-orange-500/[0.13] via-amber-500/[0.05] to-transparent p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
            <div className="w-fit shrink-0 overflow-hidden rounded-2xl border border-orange-400/35 bg-[#ea6a1f] shadow-lg shadow-orange-950/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/downloads/downloader-logo.png"
                alt="Downloader App"
                className="h-14 w-auto object-contain sm:h-16"
              />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-300/90">
                {c.downloaderBadge}
              </span>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {c.downloaderTitle} :
                </h3>
                <code className="mac-mono rounded-xl border border-orange-400/45 bg-black/45 px-3 py-1 text-base font-bold tracking-[0.14em] text-orange-200">
                  {DOWNLOADER_CODE}
                </code>
                <span className="text-[11px] text-[#8e9bb5]">
                  {c.downloaderOrFull} :
                </span>
                <button
                  type="button"
                  onClick={() => copyText("aftv-url", `aftv.news/${DOWNLOADER_CODE}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-black/35 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-300 transition hover:border-sky-400/40 hover:text-sky-200"
                  title={c.copyLink}
                >
                  <span>aftv.news/{DOWNLOADER_CODE}</span>
                  {copiedKey === "aftv-url" ? (
                    <Check className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <Copy className="h-3 w-3 opacity-70" />
                  )}
                </button>
              </div>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#b4c3d8]">
                {c.downloaderDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => copyText("downloader-code", DOWNLOADER_CODE)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98]"
          >
            {copiedKey === "downloader-code" ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {copiedKey === "downloader-code" ? c.copied : c.copyCode}
            </span>
          </button>
        </div>
      </div>

      {/* Primary Platform Cards with aligned actions and subtle watermarks */}
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {/* Android & Android TV */}
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-emerald-500/[0.06] via-black/30 to-black/40 p-5 transition hover:border-emerald-400/25 hover:bg-black/40">
          <AndroidWatermark />
          <div className="relative z-10 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                <Smartphone className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                APK
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-white">
              {c.androidTitle}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              {c.androidSub}
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <a
                href={DOWNLOAD_URLS.android}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "android" })}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-3 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{c.androidBtn}</span>
              </a>
              {resellerMode && (
                <button
                  type="button"
                  onClick={() => copyText("link-android", DOWNLOADER_AFTV_URL)}
                  title={c.copyLink}
                  aria-label={c.copyLink}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  {copiedKey === "link-android" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => copyText("downloader-code", DOWNLOADER_CODE)}
              className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#b4c3d8] transition hover:border-emerald-400/30 hover:bg-emerald-500/[0.08] hover:text-emerald-200"
            >
              {copiedKey === "downloader-code" ? (
                <Check className="h-3 w-3 shrink-0 text-emerald-300" />
              ) : (
                <Copy className="h-3 w-3 shrink-0 opacity-70" />
              )}
              <span>Downloader {DOWNLOADER_CODE}</span>
            </button>
          </div>
        </div>

        {/* Windows */}
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-sky-500/[0.06] via-black/30 to-black/40 p-5 transition hover:border-sky-400/25 hover:bg-black/40">
          <WindowsWatermark />
          <div className="relative z-10 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-300">
                <Monitor className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-sky-400/25 bg-sky-400/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-200">
                x64
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-white">
              {c.windowsTitle}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              {c.windowsSub}
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <a
                href={DOWNLOAD_URLS.windows}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "windows" })}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.08] px-3 text-xs font-semibold text-white transition hover:bg-white/[0.14]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === "fr" ? "Télécharger (.exe)" : "Download (.exe)"}</span>
              </a>
              {resellerMode && (
                <button
                  type="button"
                  onClick={() => copyText("link-windows", DOWNLOAD_URLS.windows)}
                  title={c.copyLink}
                  aria-label={c.copyLink}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  {copiedKey === "link-windows" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <a
              href={DOWNLOAD_URLS.windowsPortable}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "windows_portable" })}
              className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#b4c3d8] transition hover:border-sky-400/30 hover:bg-sky-500/[0.08] hover:text-white"
            >
              <Download className="h-3 w-3 shrink-0 opacity-70" />
              <span>{c.windowsPortable}</span>
            </a>
          </div>
        </div>

        {/* PlayStation 5 */}
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-indigo-500/[0.07] via-black/30 to-black/40 p-5 transition hover:border-indigo-400/25 hover:bg-black/40">
          <Ps5Watermark />
          <div className="relative z-10 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-400/10 text-indigo-300">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-indigo-400/25 bg-indigo-400/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-indigo-200">
                PS5
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-white">
              {c.ps5Title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              {c.ps5Sub}
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <a
                href={DOWNLOAD_URLS.ps5}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "ps5" })}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.08] px-3 text-xs font-semibold text-white transition hover:bg-white/[0.14]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{c.ps5Btn}</span>
              </a>
              {resellerMode && (
                <button
                  type="button"
                  onClick={() => copyText("link-ps5", DOWNLOAD_URLS.ps5)}
                  title={c.copyLink}
                  aria-label={c.copyLink}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  {copiedKey === "link-ps5" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <div className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 text-[11px] font-medium text-[#8e9bb5]">
              <span>Prospero Store</span>
            </div>
          </div>
        </div>

        {/* macOS (Apple Silicon) */}
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-slate-300/[0.07] via-black/30 to-black/40 p-5 transition hover:border-white/25 hover:bg-black/40">
          <MacWatermark />
          <div className="relative z-10 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-slate-200">
                <Laptop className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-200">
                M1–M4
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-white">
              macOS
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              {lang === "fr"
                ? "MacBook & macOS 14+ (Apple Silicon M1–M4) · Installateur .dmg natif."
                : "MacBook & macOS 14+ (Apple Silicon M1–M4) · Native .dmg installer."}
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <a
                href={DOWNLOAD_URLS.mac}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "mac" })}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.08] px-3 text-xs font-semibold text-white transition hover:bg-white/[0.14]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === "fr" ? "Télécharger (.dmg)" : "Download (.dmg)"}</span>
              </a>
              {resellerMode && (
                <button
                  type="button"
                  onClick={() => copyText("link-mac", DOWNLOAD_URLS.mac)}
                  title={c.copyLink}
                  aria-label={c.copyLink}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  {copiedKey === "link-mac" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <a
              href={DOWNLOAD_URLS.macZip}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "mac_zip" })}
              className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#b4c3d8] transition hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
            >
              <Download className="h-3 w-3 shrink-0 opacity-70" />
              <span>{lang === "fr" ? "Archive portable (.zip)" : "Portable (.zip)"}</span>
            </a>
          </div>
        </div>

        {/* Linux */}
        <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-amber-500/[0.06] via-black/30 to-black/40 p-5 transition hover:border-amber-400/25 hover:bg-black/40">
          <LinuxWatermark />
          <div className="relative z-10 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
                <Terminal className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-200">
                x64
              </span>
            </div>
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-white">
              Linux
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              {lang === "fr"
                ? "Ubuntu 22.04+, Debian 12+ & Mint (.deb) ou AppImage universel."
                : "Ubuntu 22.04+, Debian 12+ & Mint (.deb) or universal AppImage."}
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <a
                href={DOWNLOAD_URLS.linux}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "linux" })}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-white/[0.08] px-3 text-xs font-semibold text-white transition hover:bg-white/[0.14]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>{lang === "fr" ? "Télécharger (.deb)" : "Download (.deb)"}</span>
              </a>
              {resellerMode && (
                <button
                  type="button"
                  onClick={() => copyText("link-linux", DOWNLOAD_URLS.linux)}
                  title={c.copyLink}
                  aria-label={c.copyLink}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  {copiedKey === "link-linux" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
            <a
              href={DOWNLOAD_URLS.linuxAppImage}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackVipEvent({ event_name: "app_download_click", category: "download", label: "linux_appimage" })}
              className="flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[11px] font-medium text-[#b4c3d8] transition hover:border-amber-400/30 hover:bg-amber-500/[0.08] hover:text-white"
            >
              <Download className="h-3 w-3 shrink-0 opacity-70" />
              <span>AppImage (x64)</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

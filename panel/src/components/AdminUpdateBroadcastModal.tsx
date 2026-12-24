"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Globe2, Loader2, Megaphone, Send, X } from "lucide-react";

type LocaleCode = "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl";

const FR_COUNTRIES = new Set([
  "FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN", "SN", "CI", "CM", "GA", "RE", "BF", "ML",
]);
const ES_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "DO", "HN", "PY", "SV", "CR", "PA", "UY",
]);
const PT_COUNTRIES = new Set(["BR", "PT", "AO", "MZ"]);
const AR_COUNTRIES = new Set(["SA", "AE", "EG", "SY", "LY", "QA", "KW", "BH", "OM", "JO", "LB", "IQ"]);
const ZH_COUNTRIES = new Set(["CN", "TW", "HK", "MO"]);
const RU_COUNTRIES = new Set(["RU", "BY", "KZ", "KG"]);
const DE_COUNTRIES = new Set(["DE", "AT"]);
const IT_COUNTRIES = new Set(["IT", "SM", "VA"]);
const NL_COUNTRIES = new Set(["NL"]);

function detectLocale(countryCode?: string | null): LocaleCode {
  const cc = (countryCode || "").trim().toUpperCase();
  if (FR_COUNTRIES.has(cc)) return "fr";
  if (ES_COUNTRIES.has(cc)) return "es";
  if (PT_COUNTRIES.has(cc)) return "pt";
  if (AR_COUNTRIES.has(cc)) return "ar";
  if (cc === "JP") return "ja";
  if (ZH_COUNTRIES.has(cc)) return "zh";
  if (RU_COUNTRIES.has(cc)) return "ru";
  if (DE_COUNTRIES.has(cc)) return "de";
  if (IT_COUNTRIES.has(cc)) return "it";
  if (NL_COUNTRIES.has(cc)) return "nl";
  return "en";
}

const LOCALE_LABELS: Record<LocaleCode, string> = {
  fr: "FR",
  en: "EN",
  es: "ES",
  pt: "PT",
  ar: "AR",
  ja: "JA",
  zh: "ZH",
  ru: "RU",
  de: "DE",
  it: "IT",
  nl: "NL",
};

const PREVIEW_TEMPLATES: Record<
  LocaleCode,
  { subject: (v: string) => string; intro: (v: string) => string; defaultNotes: string }
> = {
  fr: {
    subject: (v) => `Nouvelle mise à jour ApazPlayer v${v} disponible`,
    intro: (v) => `Une nouvelle mise à jour d'ApazPlayer (v${v}) vient d'être publiée.`,
    defaultNotes:
      "• Améliorations de fluidité et de stabilité du lecteur\n• Optimisations de l'interface et de la navigation\n• Correctifs généraux pour une meilleure expérience",
  },
  en: {
    subject: (v) => `New ApazPlayer v${v} update available`,
    intro: (v) => `A new ApazPlayer update (v${v}) has just been released.`,
    defaultNotes:
      "• Improved player smoothness and playback stability\n• Interface and navigation optimizations\n• General fixes for an even better viewing experience",
  },
  es: {
    subject: (v) => `Nueva actualización ApazPlayer v${v} disponible`,
    intro: (v) => `Acabamos de lanzar una nueva actualización de ApazPlayer (v${v}).`,
    defaultNotes:
      "• Mejoras de fluidez y estabilidad en la reproducción\n• Optimizaciones de la interfaz y navegación\n• Correcciones generales para una mejor experiencia",
  },
  pt: {
    subject: (v) => `Nova atualização ApazPlayer v${v} disponível`,
    intro: (v) => `Uma nova atualização do ApazPlayer (v${v}) acabou de ser lançada.`,
    defaultNotes:
      "• Melhorias de fluidez e estabilidade na reprodução\n• Otimizações na interface e na navegação\n• Correções gerais para uma experiência ainda melhor",
  },
  ar: {
    subject: (v) => `تحديث جديد لـ ApazPlayer v${v} متاح الآن`,
    intro: (v) => `يتوفر الآن تحديث جديد لتطبيق ApazPlayer (v${v}).`,
    defaultNotes:
      "• تحسينات في سرعة واستقرار المشغل\n• تحسينات في الواجهة وسهولة التصفح\n• إصلاحات عامة لتجربة مشاهدة أفضل",
  },
  ja: {
    subject: (v) => `ApazPlayer v${v} 新しいアップデートが利用可能です`,
    intro: (v) => `ApazPlayer の新バージョン (v${v}) がリリースされました。`,
    defaultNotes:
      "• プレーヤーの動作速度と安定性の向上\n• インターフェースおよび操作性の改善\n• より快適な視聴体験のための全般的な修正",
  },
  zh: {
    subject: (v) => `ApazPlayer v${v} 新版本已发布`,
    intro: (v) => `ApazPlayer 新版本 (v${v}) 现已发布。`,
    defaultNotes:
      "• 提升播放器流畅度与稳定性\n• 优化界面与导航体验\n• 常规修复，带来更佳观影体验",
  },
  ru: {
    subject: (v) => `Доступно обновление ApazPlayer v${v}`,
    intro: (v) => `Вышла новая версия ApazPlayer (v${v}).`,
    defaultNotes:
      "• Повышена плавность и стабильность воспроизведения\n• Улучшены интерфейс и навигация\n• Общие исправления для ещё более комфортного просмотра",
  },
  de: {
    subject: (v) => `Neue ApazPlayer v${v} Aktualisierung verfügbar`,
    intro: (v) => `Eine neue ApazPlayer-Aktualisierung (v${v}) wurde gerade veröffentlicht.`,
    defaultNotes:
      "• Verbesserte Spielerflüssigkeit und Wiedergabestabilität\n• Optimierungen der Benutzeroberfläche und Navigation\n• Allgemeine Fehlerbehebungen für ein noch besseres Seherlebnis",
  },
  it: {
    subject: (v) => `Nuovo aggiornamento ApazPlayer v${v} disponibile`,
    intro: (v) => `È stato appena rilasciato un nuovo aggiornamento di ApazPlayer (v${v}).`,
    defaultNotes:
      "• Miglioramenti della fluidità e stabilità della riproduzione\n• Ottimizzazioni dell'interfaccia e della navigazione\n• Correzioni generali per un'esperienza visiva ancora migliore",
  },
  nl: {
    subject: (v) => `Nieuwe ApazPlayer v${v} update beschikbaar`,
    intro: (v) => `Er is zojuist een nieuwe ApazPlayer-update (v${v}) uitgebracht.`,
    defaultNotes:
      "• Verbeterde soepelheid van de speler en stabiliteit van de afspelen\n• Optimalisaties van de interface en navigatie\n• Algemene bugfixes voor een nog betere kijkervaring",
  },
};

export interface BroadcastRecipientPayment {
  id: string;
  customer_email: string | null;
  device_country_code?: string | null;
  device_platform?: string | null;
  device_app_version?: string | null;
}

interface AdminUpdateBroadcastModalProps {
  open: boolean;
  selectedPayments: BroadcastRecipientPayment[];
  defaultPlatform?: string;
  onClose: () => void;
  onSent: (summaryText: string) => void;
}

export function AdminUpdateBroadcastModal({
  open,
  selectedPayments,
  defaultPlatform = "auto",
  onClose,
  onSent,
}: AdminUpdateBroadcastModalProps) {
  const [version, setVersion] = useState("");
  const [latestVersions, setLatestVersions] = useState<Record<string, string>>({});
  const [platform, setPlatform] = useState(defaultPlatform);
  const [customMode, setCustomMode] = useState(false);
  const [activeNoteTab, setActiveNoteTab] = useState<LocaleCode>("fr");
  const [notesByLocale, setNotesByLocale] = useState<Record<LocaleCode, string>>({
    fr: "",
    en: "",
    es: "",
    pt: "",
    ar: "",
    ja: "",
    zh: "",
    ru: "",
    de: "",
    it: "",
    nl: "",
  });
  const [previewLocale, setPreviewLocale] = useState<LocaleCode>("fr");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recipientSummary = useMemo(() => {
    const seen = new Set<string>();
    const byLocale: Record<LocaleCode, number> = { fr: 0, en: 0, es: 0, pt: 0, ar: 0, ja: 0, zh: 0, ru: 0, de: 0, it: 0, nl: 0 };
    for (const p of selectedPayments) {
      const email = (p.customer_email || "").trim().toLowerCase();
      if (!email || !email.includes("@") || seen.has(email)) continue;
      seen.add(email);
      const loc = detectLocale(p.device_country_code);
      byLocale[loc]++;
    }
    const activeLocales = (Object.keys(byLocale) as LocaleCode[]).filter((k) => byLocale[k] > 0);
    return { uniqueCount: seen.size, byLocale, activeLocales };
  }, [selectedPayments]);

  const inferredPlatform = useMemo(() => {
    if (platform && platform !== "auto") return platform;
    const firstPlat = selectedPayments.find((p) => p.device_platform)?.device_platform;
    return firstPlat || "ps5";
  }, [platform, selectedPayments]);

  useEffect(() => {
    if (!open) return;
    const initialPlat = defaultPlatform && defaultPlatform !== "all" ? defaultPlatform : "auto";
    setPlatform(initialPlat);
    setError(null);
    if (recipientSummary.activeLocales.length > 0) {
      setPreviewLocale(recipientSummary.activeLocales[0]);
    }
    fetch("/api/admin/latest-versions", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && json.versions && typeof json.versions === "object") {
          setLatestVersions(json.versions as Record<string, string>);
        }
      })
      .catch(() => {});
  }, [open, defaultPlatform, recipientSummary.activeLocales]);

  useEffect(() => {
    if (!open) return;
    const autoVer = latestVersions[inferredPlatform] || latestVersions.ps5 || latestVersions.windows;
    if (autoVer) setVersion(autoVer);
  }, [open, inferredPlatform, latestVersions]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !sending) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, sending, onClose]);

  if (!open) return null;

  const cleanVer = version.trim().replace(/^v/i, "") || "…";
  const previewTpl = PREVIEW_TEMPLATES[previewLocale];
  const previewBodyNotes =
    customMode &&
    (notesByLocale[previewLocale].trim() || notesByLocale.en.trim() || notesByLocale.fr.trim())
      ? notesByLocale[previewLocale].trim() || notesByLocale.en.trim() || notesByLocale.fr.trim()
      : previewTpl.defaultNotes;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (recipientSummary.uniqueCount === 0) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/payments/broadcast-update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_ids: selectedPayments.map((p) => p.id),
          version: cleanVer,
          platform,
          notes_by_locale: customMode ? notesByLocale : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Échec de l'envoi groupé.");
      } else {
        const locParts = (Object.entries(json.by_locale || {}) as Array<[string, number]>)
          .filter(([, count]) => count > 0)
          .map(([k, count]) => `${count} ${k.toUpperCase()}`)
          .join(" · ");
        onSent(
          `Mise à jour v${cleanVer} envoyée à ${json.sent} client(s) (${locParts})${
            json.failed > 0 ? ` — ${json.failed} échec(s)` : ""
          }.`
        );
        onClose();
      }
    } catch {
      setError("Erreur réseau lors de l'envoi groupé.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={() => {
          if (!sending) onClose();
        }}
        className="fixed inset-0 bg-[#020814]/75 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-[#40baff]/30 bg-[#061226]/95 shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#40baff]/15 text-[#7dede5]">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Annoncer une mise à jour</h2>
              <p className="text-[11px] text-[#8e9bb5]">
                Chaque client reçoit l&apos;e-mail dans la langue de son pays, avec le lien de son support.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-6">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Recipients summary by language */}
          <div className="rounded-2xl border border-[#7dede5]/25 bg-[#7dede5]/[0.06] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <Globe2 className="h-3.5 w-3.5 text-[#7dede5]" />
                {recipientSummary.uniqueCount} destinataire{recipientSummary.uniqueCount > 1 ? "s" : ""} unique
                {recipientSummary.uniqueCount > 1 ? "s" : ""}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {recipientSummary.activeLocales.map((loc) => (
                  <span
                    key={loc}
                    className="rounded-full border border-[#7dede5]/30 bg-[#040d1c]/70 px-2 py-0.5 text-[10px] font-bold text-[#7dede5]"
                  >
                    {recipientSummary.byLocale[loc]} {LOCALE_LABELS[loc]}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Version & Platform */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#c5d9e8]">Numéro de version</label>
              <input
                type="text"
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="ex. 1.0.4"
                className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#c5d9e8]">Plateforme ciblée</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="auto">Automatique (selon chaque appareil)</option>
                <option value="ps5">PlayStation 5</option>
                <option value="windows">Windows</option>
                <option value="android_tv">Android / Android TV</option>
                <option value="macos">macOS</option>
                <option value="tizen">Samsung Tizen</option>
                <option value="webos">LG webOS</option>
              </select>
            </div>
          </div>

          {/* Mode toggle: Standard vs Custom notes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[#c5d9e8]">Contenu des nouveautés</label>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#040d1c] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCustomMode(false)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    !customMode ? "bg-[#40baff]/25 text-white" : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  Standard (1 clic)
                </button>
                <button
                  type="button"
                  onClick={() => setCustomMode(true)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    customMode ? "bg-[#40baff]/25 text-white" : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  Personnalisé
                </button>
              </div>
            </div>

            {customMode && (
              <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex flex-wrap gap-1">
                  {(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"] as LocaleCode[]).map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => {
                        setActiveNoteTab(loc);
                        setPreviewLocale(loc);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                        activeNoteTab === loc
                          ? "bg-[#7dede5]/20 text-[#7dede5] ring-1 ring-[#7dede5]/40"
                          : "bg-white/5 text-[#8e9bb5] hover:text-white"
                      }`}
                    >
                      {LOCALE_LABELS[loc]}
                      {notesByLocale[loc].trim() ? " ✓" : ""}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  dir={activeNoteTab === "ar" ? "rtl" : "ltr"}
                  value={notesByLocale[activeNoteTab]}
                  onChange={(e) =>
                    setNotesByLocale((prev) => ({ ...prev, [activeNoteTab]: e.target.value }))
                  }
                  placeholder={`Points forts en ${LOCALE_LABELS[activeNoteTab]} (laisser vide pour utiliser le texte par défaut)…`}
                  className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}
          </div>

          {/* Live localized preview */}
          <div className="space-y-2 rounded-2xl border border-white/10 bg-[#040d1c]/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8e9bb5]">
                Aperçu du message
              </span>
              <div className="flex gap-1">
                {(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"] as LocaleCode[]).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setPreviewLocale(loc)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      previewLocale === loc
                        ? "bg-[#40baff]/25 text-white"
                        : "text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {LOCALE_LABELS[loc]}
                  </button>
                ))}
              </div>
            </div>
            <div
              key={previewLocale}
              data-no-i18n="true"
              dir={previewLocale === "ar" ? "rtl" : "ltr"}
              className="space-y-1.5 text-xs"
            >
              <div className="font-bold text-[#7dede5]">{previewTpl.subject(cleanVer)}</div>
              <div className="text-[#c5d9e8]">{previewTpl.intro(cleanVer)}</div>
              <div className="whitespace-pre-line rounded-xl bg-white/[0.03] px-3 py-2 text-[11px] text-[#dbe8f5]">
                {previewBodyNotes}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-[#c5d9e8] hover:bg-white/10"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={sending || recipientSummary.uniqueCount === 0}
              className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-40"
            >
              {sending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Envoi en cours…
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Envoyer à {recipientSummary.uniqueCount} client{recipientSummary.uniqueCount > 1 ? "s" : ""}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

void CheckCircle2;

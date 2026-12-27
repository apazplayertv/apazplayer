"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  MonitorSmartphone,
  Sparkles,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import type { ExternalVoucherState } from "@/lib/vip-external-voucher";
import { isChristmasSeason } from "@/components/VipChristmasSnow";

interface Copy {
  badge: string;
  instant: string;
  title: string;
  sub: string;
  cta: string;
  formTitle: string;
  formSub: string;
  name: string;
  email: string;
  submit: string;
  cancel: string;
  loading: string;
  readyBadge: string;
  usedBadge: string;
  copy: string;
  copied: string;
  activateCta: string;
  sentHint: string;
  errGeneric: string;
}

const COPY: Record<PanelLang, Copy> = {
  fr: {
    badge: "2ᵉ écran · Offert",
    instant: "Instantané",
    title: "Voucher 1 app hors PS5",
    sub: "TV, Android, PC ou Mac · Code envoyé par mail & messagerie.",
    cta: "Obtenir mon voucher",
    formTitle: "Votre voucher immédiat",
    formSub: "Affiché à l'écran + envoyé par e-mail et messagerie.",
    name: "Pseudo *",
    email: "E-mail *",
    submit: "Recevoir mon code",
    cancel: "Annuler",
    loading: "Génération…",
    readyBadge: "Voucher prêt",
    usedBadge: "Appareil activé",
    copy: "Copier",
    copied: "Copié",
    activateCta: "Activer un appareil",
    sentHint: "Envoyé aussi dans Messagerie & par e-mail.",
    errGeneric: "Impossible de générer le code.",
  },
  en: {
    badge: "2nd screen · Free",
    instant: "Instant",
    title: "Free 2nd-device voucher",
    sub: "TV, Android, PC or Mac · Sent by email & inbox.",
    cta: "Get my voucher",
    formTitle: "Your instant voucher",
    formSub: "Shown immediately + sent by email & inbox.",
    name: "Nickname *",
    email: "Email *",
    submit: "Get my code",
    cancel: "Cancel",
    loading: "Generating…",
    readyBadge: "Voucher ready",
    usedBadge: "Device activated",
    copy: "Copy",
    copied: "Copied",
    activateCta: "Activate a device",
    sentHint: "Also sent to Messages & email.",
    errGeneric: "Unable to generate code.",
  },
  es: {
    badge: "2.ª pantalla · Gratis",
    instant: "Al instante",
    title: "Voucher 2.º dispositivo",
    sub: "TV, Android, PC o Mac · Enviado por correo y mensajería.",
    cta: "Obtener mi voucher",
    formTitle: "Tu voucher inmediato",
    formSub: "Visible al instante + enviado por correo y mensajería.",
    name: "Alias *",
    email: "Correo *",
    submit: "Recibir mi código",
    cancel: "Cancelar",
    loading: "Generando…",
    readyBadge: "Voucher listo",
    usedBadge: "Dispositivo activado",
    copy: "Copiar",
    copied: "Copiado",
    activateCta: "Activar dispositivo",
    sentHint: "Enviado también en Mensajería y correo.",
    errGeneric: "No se pudo generar el código.",
  },
  pt: {
    badge: "2.ª tela · Grátis",
    instant: "Na hora",
    title: "Voucher 2.º aparelho",
    sub: "TV, Android, PC ou Mac · Enviado por e-mail e mensagens.",
    cta: "Pegar meu voucher",
    formTitle: "Seu voucher imediato",
    formSub: "Exibido na hora + enviado por e-mail e mensagens.",
    name: "Apelido *",
    email: "E-mail *",
    submit: "Receber código",
    cancel: "Cancelar",
    loading: "Gerando…",
    readyBadge: "Voucher pronto",
    usedBadge: "Aparelho ativado",
    copy: "Copiar",
    copied: "Copiado",
    activateCta: "Ativar aparelho",
    sentHint: "Enviado também em Mensagens e e-mail.",
    errGeneric: "Não foi possível gerar o código.",
  },
  ar: {
    badge: "شاشة ثانية · مجاناً",
    instant: "فوري",
    title: "قسيمة تطبيق إضافي",
    sub: "تلفاز أو أندرويد أو كمبيوتر · رمز فوري بالبريد والرسائل.",
    cta: "احصل على القسيمة",
    formTitle: "قسيمتك الفورية",
    formSub: "تظهر فوراً وتُرسل للبريد والرسائل.",
    name: "الاسم *",
    email: "البريد الإلكتروني *",
    submit: "استلام الرمز",
    cancel: "إلغاء",
    loading: "جاري الإنشاء…",
    readyBadge: "القسيمة جاهزة",
    usedBadge: "تم تفعيل الجهاز",
    copy: "نسخ",
    copied: "تم النسخ",
    activateCta: "تفعيل جهاز",
    sentHint: "أُرسل أيضاً في الرسائل والبريد.",
    errGeneric: "تعذر إنشاء الرمز.",
  },
  ja: {
    badge: "2台目 · 無料",
    instant: "即時発行",
    title: "別端末用バウチャー",
    sub: "TV・Android・PC・Mac対応 · メール＆受信箱にも送信。",
    cta: "バウチャーを取得",
    formTitle: "即時バウチャー発行",
    formSub: "すぐ表示＋メールとメッセージにも送信。",
    name: "ニックネーム *",
    email: "メール *",
    submit: "コードを受け取る",
    cancel: "キャンセル",
    loading: "発行中…",
    readyBadge: "コード準備完了",
    usedBadge: "端末有効化済み",
    copy: "コピー",
    copied: "コピー済",
    activateCta: "端末を有効化",
    sentHint: "メッセージとメールにも送信しました。",
    errGeneric: "コードを発行できませんでした。",
  },
  zh: {
    badge: "第二设备 · 免费",
    instant: "即时获取",
    title: "赠送跨设备激活码",
    sub: "支持电视/安卓/PC/Mac · 同步发送至邮件和站内信。",
    cta: "领取激活码",
    formTitle: "立即获取激活码",
    formSub: "立即显示，并同步发送至邮箱和消息。",
    name: "昵称 *",
    email: "邮箱 *",
    submit: "获取激活码",
    cancel: "取消",
    loading: "生成中…",
    readyBadge: "激活码已就绪",
    usedBadge: "设备已激活",
    copy: "复制",
    copied: "已复制",
    activateCta: "去激活设备",
    sentHint: "已同步发送至站内信和邮箱。",
    errGeneric: "暂时无法生成激活码。",
  },
  ru: {
    badge: "2-й экран · Бесплатно",
    instant: "Мгновенно",
    title: "Ваучер для 2-го экрана",
    sub: "ТВ, Android, ПК или Mac · Сразу на экран, в чат и на почту.",
    cta: "Получить ваучер",
    formTitle: "Ваш мгновенный ваучер",
    formSub: "Появится сразу + придёт в сообщения и на e-mail.",
    name: "Ник *",
    email: "E-mail *",
    submit: "Получить код",
    cancel: "Отмена",
    loading: "Создаём…",
    readyBadge: "Ваучер готов",
    usedBadge: "Устройство активно",
    copy: "Копировать",
    copied: "Скопировано",
    activateCta: "Активировать",
    sentHint: "Также отправлено в Сообщения и на почту.",
    errGeneric: "Не удалось создать код.",
  },
  de: {
    badge: "2. Bildschirm · Kostenlos",
    instant: "Sofort",
    title: "Kostenloser Gutschein für 2. Gerät",
    sub: "TV, Android, PC oder Mac · Per E-Mail & Postfach gesendet.",
    cta: "Hol dir meinen Gutschein",
    formTitle: "Dein Sofortgutschein",
    formSub: "Sofort angezeigt + per E-Mail & Postfach gesendet.",
    name: "Spitzname *",
    email: "E-Mail *",
    submit: "Hol dir meinen Code",
    cancel: "Abbrechen",
    loading: "Generiere…",
    readyBadge: "Gutschein bereit",
    usedBadge: "Gerät aktiviert",
    copy: "Kopieren",
    copied: "Kopiert",
    activateCta: "Ein Gerät aktivieren",
    sentHint: "Auch an Nachrichten & E-Mail gesendet.",
    errGeneric: "Code konnte nicht generiert werden.",
  },
  it: {
    badge: "2° schermo · Gratuito",
    instant: "Immediato",
    title: "Buono per 2° dispositivo gratuito",
    sub: "TV, Android, PC o Mac · Inviato via email e nella posta in arrivo.",
    cta: "Ottieni il mio buono",
    formTitle: "Il tuo buono immediato",
    formSub: "Mostrato immediatamente + inviato via email e nella posta in arrivo.",
    name: "Soprannome *",
    email: "Email *",
    submit: "Ottieni il mio codice",
    cancel: "Annulla",
    loading: "Generando…",
    readyBadge: "Buono pronto",
    usedBadge: "Dispositivo attivato",
    copy: "Copia",
    copied: "Copiato",
    activateCta: "Attiva un dispositivo",
    sentHint: "Inviato anche a Messaggi e email.",
    errGeneric: "Impossibile generare il codice.",
  },
  nl: {
    badge: "2e scherm · Gratis",
    instant: "Direct",
    title: "Gratis 2e-apparaat voucher",
    sub: "TV, Android, PC of Mac · Per e-mail & inbox verzonden.",
    cta: "Krijg mijn voucher",
    formTitle: "Jouw directe voucher",
    formSub: "Onmiddellijk weergegeven + per e-mail & inbox verzonden.",
    name: "Bijnaam *",
    email: "E-mail *",
    submit: "Krijg mijn code",
    cancel: "Annuleren",
    loading: "Genereren…",
    readyBadge: "Voucher klaar",
    usedBadge: "Apparaat geactiveerd",
    copy: "Kopiëren",
    copied: "Gekopieerd",
    activateCta: "Activeer een apparaat",
    sentHint: "Ook verzonden naar Berichten & e-mail.",
    errGeneric: "Kon code niet genereren.",
  },
  pl: {
    badge: "2. ekran · Gratis",
    instant: "Od razu",
    title: "Darmowy voucher na 2. urządzenie",
    sub: "TV, Android, PC lub Mac · Wysłano e-mailem i do skrzynki.",
    cta: "Odbierz voucher",
    formTitle: "Twój natychmiastowy voucher",
    formSub: "Widoczny od razu + wysłany e-mailem i do wiadomości.",
    name: "Pseudonim *",
    email: "E-mail *",
    submit: "Odbierz kod",
    cancel: "Anuluj",
    loading: "Generowanie…",
    readyBadge: "Voucher gotowy",
    usedBadge: "Urządzenie aktywowane",
    copy: "Kopiuj",
    copied: "Skopiowano",
    activateCta: "Aktywuj urządzenie",
    sentHint: "Wysłano również do Wiadomości i na e-mail.",
    errGeneric: "Nie udało się wygenerować kodu.",
  },
  tr: {
    badge: "2. ekran · Ücretsiz",
    instant: "Anında",
    title: "Ücretsiz 2. cihaz kuponu",
    sub: "TV, Android, PC veya Mac · E-posta ve gelen kutusuna gönderilir.",
    cta: "Kuponumu al",
    formTitle: "Anında kuponunuz",
    formSub: "Hemen gösterilir + e-posta ve mesajlara gönderilir.",
    name: "Takma ad *",
    email: "E-posta *",
    submit: "Kodumu al",
    cancel: "İptal",
    loading: "Oluşturuluyor…",
    readyBadge: "Kupon hazır",
    usedBadge: "Cihaz etkinleştirildi",
    copy: "Kopyala",
    copied: "Kopyalandı",
    activateCta: "Cihaz etkinleştir",
    sentHint: "Mesajlara ve e-postaya da gönderildi.",
    errGeneric: "Kod oluşturulamadı.",
  },
};

export function VipMultiScreenCard({
  lang,
  initialState,
  defaultName,
  defaultEmail,
  openFormSignal,
  onOpenActivation,
  onClaimed,
}: {
  lang: PanelLang;
  initialState?: ExternalVoucherState | null;
  defaultName?: string;
  defaultEmail?: string;
  openFormSignal?: number;
  onOpenActivation: (voucherCode?: string) => void;
  onClaimed?: (next: ExternalVoucherState) => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const [state, setState] = useState<ExternalVoucherState | null>(initialState ?? null);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState(defaultName || "");
  const [email, setEmail] = useState(defaultEmail || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialState) {
      setState(initialState);
    }
  }, [initialState]);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultEmail && !email) setEmail(defaultEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultName, defaultEmail]);

  useEffect(() => {
    if (!openFormSignal) return;
    if (!state?.claimed) {
      setError(null);
      setFormOpen(true);
    }
  }, [openFormSignal, state?.claimed]);

  if (state && !state.enabled) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/external-voucher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || c.errGeneric);
        return;
      }
      const next = data as ExternalVoucherState;
      setState(next);
      setFormOpen(false);
      onClaimed?.(next);
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!state?.code) return;
    try {
      await navigator.clipboard.writeText(state.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  }

  const shell =
    "vip-bento-card voucher-glow flex h-full flex-col justify-between rounded-[24px] border border-cyan-300/25 bg-gradient-to-br from-cyan-400/[0.10] via-[#0a1426]/85 to-indigo-500/[0.08] p-5 backdrop-blur-2xl";

  // CLAIMED STATE
  if (state?.claimed && state.code) {
    const isRedeemed = Boolean(state.redeemed_at);
    return (
      <section id="vip-multiscreen-card" className={shell}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-cyan-400/12 blur-3xl"
        />
        <div className="relative z-10 flex h-full flex-col justify-between gap-3.5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isRedeemed
                    ? "border-emerald-400/30 bg-emerald-400/12 text-emerald-200"
                    : "border-cyan-300/30 bg-cyan-300/12 text-cyan-200"
                }`}
              >
                {isRedeemed ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                ) : (
                  <KeyRound className="h-3 w-3 shrink-0" />
                )}
                {isRedeemed ? c.usedBadge : c.readyBadge}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-black/35 px-3.5 py-2.5">
              <span className="mac-mono truncate text-sm font-bold tracking-wider text-cyan-100 sm:text-base">
                {state.code}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/[0.16]"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? c.copied : c.copy}</span>
              </button>
            </div>

            {isRedeemed && state.redeemed_device ? (
              <p className="mt-2 text-xs text-emerald-200/90">
                {state.redeemed_device.platform} ·{" "}
                <span className="mac-mono">{state.redeemed_device.member_code}</span> ({state.redeemed_device.masked_mac})
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-[#8e9bb5]">{c.sentHint}</p>
            )}
          </div>

          {!isRedeemed && (
            <button
              type="button"
              onClick={() => onOpenActivation(state.code || undefined)}
              className="btn-apaz cta-sweep inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              <span>{c.activateCta}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>
    );
  }

  // OFFER / FORM STATE
  return (
    <section id="vip-multiscreen-card" className={shell}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-cyan-400/12 blur-3xl"
      />

      {!formOpen ? (
        <div className="relative z-10 flex h-full flex-col justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-300/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-200">
                <MonitorSmartphone className="h-3 w-3 shrink-0" />
                {isChristmasSeason() ? `❄️ ${c.badge}` : c.badge}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                <Sparkles className="h-3 w-3" />
                {c.instant}
              </span>
            </div>
            <h2 className="mt-3 text-lg font-semibold tracking-tight text-white sm:text-xl">{c.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a8bcd6]">{c.sub}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setFormOpen(true);
            }}
            className="btn-apaz cta-sweep inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold active:scale-[0.98]"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {c.cta}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="relative z-10 space-y-2.5">
          <div>
            <h2 className="text-sm font-semibold text-white">{c.formTitle}</h2>
            <p className="mt-0.5 text-[11px] text-[#8e9bb5]">{c.formSub}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              required
              autoFocus
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={c.name}
              autoComplete="nickname"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2.5 text-[15px] text-white outline-none placeholder:text-[#6e7e99] focus:border-cyan-300/70 sm:text-xs"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={c.email}
              autoComplete="email"
              className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2.5 text-[15px] text-white outline-none placeholder:text-[#6e7e99] focus:border-cyan-300/70 sm:text-xs"
            />
          </div>
          {error && <p className="rounded-xl bg-rose-500/12 px-3 py-1.5 text-[11px] text-rose-200">{error}</p>}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="submit"
              disabled={busy}
              className="btn-apaz inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {busy ? c.loading : c.submit}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full px-3 py-2 text-xs text-[#8e9bb5] transition hover:text-white"
            >
              {c.cancel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

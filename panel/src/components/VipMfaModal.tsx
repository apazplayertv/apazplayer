"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

interface MfaCopy {
  title: string;
  subtitle: string;
  activeTitle: string;
  activeSub: string;
  inactiveTitle: string;
  inactiveSub: string;
  activateBtn: string;
  step1: string;
  manualKey: string;
  copied: string;
  copy: string;
  step2: string;
  codePlaceholder: string;
  confirmBtn: string;
  confirming: string;
  cancelBtn: string;
  disablePrompt: string;
  disableBtn: string;
  disabling: string;
  enabledOk: string;
  disabledOk: string;
  recoveryHint: string;
  errGeneric: string;
}

const COPY: Record<PanelLang, MfaCopy> = {
  fr: {
    title: "Sécurité Google 2FA",
    subtitle: "Protégez votre Espace Membre VIP avec Google Authenticator (optionnel).",
    activeTitle: "Double authentification activée",
    activeSub: "Un code à 6 chiffres est demandé à chaque nouvelle connexion.",
    inactiveTitle: "2FA non activée",
    inactiveSub: "Ajoutez une protection supplémentaire : même si quelqu'un voit votre code membre sur votre TV, il ne pourra pas entrer.",
    activateBtn: "Activer Google 2FA",
    step1: "1. Scannez ce QR code avec Google Authenticator, Apple Mots de passe ou Authy :",
    manualKey: "Ou saisissez la clé manuellement :",
    copied: "Copié !",
    copy: "Copier",
    step2: "2. Saisissez le code à 6 chiffres affiché dans votre application :",
    codePlaceholder: "000 000",
    confirmBtn: "Confirmer et activer",
    confirming: "Vérification…",
    cancelBtn: "Annuler",
    disablePrompt: "Pour désactiver la 2FA, saisissez votre code actuel à 6 chiffres :",
    disableBtn: "Désactiver la 2FA",
    disabling: "Désactivation…",
    enabledOk: "Double authentification (2FA) activée avec succès !",
    disabledOk: "Double authentification désactivée.",
    recoveryHint: "Si vous perdez votre téléphone, notre équipe peut réinitialiser votre 2FA sur demande.",
    errGeneric: "Opération impossible pour le moment.",
  },
  en: {
    title: "Google 2FA Security",
    subtitle: "Protect your VIP Member Area with Google Authenticator (optional).",
    activeTitle: "Two-factor authentication active",
    activeSub: "A 6-digit code is required on every new sign-in.",
    inactiveTitle: "2FA not enabled",
    inactiveSub: "Add extra security: even if someone sees your member code on your TV, they won't be able to sign in.",
    activateBtn: "Enable Google 2FA",
    step1: "1. Scan this QR code with Google Authenticator, Apple Passwords or Authy:",
    manualKey: "Or enter the key manually:",
    copied: "Copied!",
    copy: "Copy",
    step2: "2. Enter the 6-digit code shown in your authenticator app:",
    codePlaceholder: "000 000",
    confirmBtn: "Confirm and enable",
    confirming: "Verifying…",
    cancelBtn: "Cancel",
    disablePrompt: "To disable 2FA, enter your current 6-digit code:",
    disableBtn: "Disable 2FA",
    disabling: "Disabling…",
    enabledOk: "Two-factor authentication (2FA) enabled!",
    disabledOk: "Two-factor authentication disabled.",
    recoveryHint: "If you lose your phone, our support team can reset your 2FA upon request.",
    errGeneric: "Unable to complete this action right now.",
  },
  es: {
    title: "Seguridad Google 2FA",
    subtitle: "Protege tu Área VIP con Google Authenticator (opcional).",
    activeTitle: "Autenticación en dos pasos activa",
    activeSub: "Se pedirá un código de 6 dígitos en cada nuevo inicio de sesión.",
    inactiveTitle: "2FA no activada",
    inactiveSub: "Añade seguridad extra: aunque alguien vea tu código en la TV, no podrá entrar.",
    activateBtn: "Activar Google 2FA",
    step1: "1. Escanea este código QR con Google Authenticator o Authy:",
    manualKey: "O introduce la clave manualmente:",
    copied: "¡Copiado!",
    copy: "Copiar",
    step2: "2. Introduce el código de 6 dígitos de tu app:",
    codePlaceholder: "000 000",
    confirmBtn: "Confirmar y activar",
    confirming: "Verificando…",
    cancelBtn: "Cancelar",
    disablePrompt: "Para desactivar 2FA, introduce tu código actual de 6 dígitos:",
    disableBtn: "Desactivar 2FA",
    disabling: "Desactivando…",
    enabledOk: "¡Autenticación en dos pasos activada!",
    disabledOk: "Autenticación en dos pasos desactivada.",
    recoveryHint: "Si pierdes tu teléfono, nuestro equipo puede restablecer tu 2FA.",
    errGeneric: "No se pudo completar la acción ahora.",
  },
  pt: {
    title: "Segurança Google 2FA",
    subtitle: "Proteja sua Área VIP com o Google Authenticator (opcional).",
    activeTitle: "Autenticação em 2 etapas ativa",
    activeSub: "Um código de 6 dígitos será pedido a cada novo acesso.",
    inactiveTitle: "2FA desativada",
    inactiveSub: "Adicione proteção extra: mesmo que alguém veja seu código na TV, não conseguirá entrar.",
    activateBtn: "Ativar Google 2FA",
    step1: "1. Escaneie este QR code com o Google Authenticator ou Authy:",
    manualKey: "Ou digite a chave manualmente:",
    copied: "Copiado!",
    copy: "Copiar",
    step2: "2. Digite o código de 6 dígitos exibido no app:",
    codePlaceholder: "000 000",
    confirmBtn: "Confirmar e ativar",
    confirming: "Verificando…",
    cancelBtn: "Cancelar",
    disablePrompt: "Para desativar o 2FA, informe seu código atual de 6 dígitos:",
    disableBtn: "Desativar 2FA",
    disabling: "Desativando…",
    enabledOk: "Autenticação em 2 etapas ativada!",
    disabledOk: "Autenticação em 2 etapas desativada.",
    recoveryHint: "Se perder o celular, nossa equipe pode redefinir seu 2FA.",
    errGeneric: "Não foi possível concluir agora.",
  },
  ar: {
    title: "أمان Google 2FA",
    subtitle: "احمِ مساحة VIP الخاصة بك عبر Google Authenticator (اختياري).",
    activeTitle: "التحقق بخطوتين مفعّل",
    activeSub: "يُطلب رمز من 6 أرقام عند كل تسجيل دخول جديد.",
    inactiveTitle: "التحقق بخطوتين غير مفعّل",
    inactiveSub: "أضف حماية إضافية: حتى لو شاهد أحد رمزك على التلفاز لن يتمكن من الدخول.",
    activateBtn: "تفعيل Google 2FA",
    step1: "1. امسح رمز QR عبر تطبيق Google Authenticator:",
    manualKey: "أو أدخل المفتاح يدوياً:",
    copied: "تم النسخ!",
    copy: "نسخ",
    step2: "2. أدخل الرمز المكوّن من 6 أرقام الظاهر في التطبيق:",
    codePlaceholder: "000 000",
    confirmBtn: "تأكيد وتفعيل",
    confirming: "جاري التحقق…",
    cancelBtn: "إلغاء",
    disablePrompt: "لإيقاف التحقق بخطوتين، أدخل الرمز الحالي من 6 أرقام:",
    disableBtn: "إيقاف 2FA",
    disabling: "جاري الإيقاف…",
    enabledOk: "تم تفعيل التحقق بخطوتين بنجاح!",
    disabledOk: "تم إيقاف التحقق بخطوتين.",
    recoveryHint: "في حال فقدان هاتفك، يمكن لفريقنا إعادة ضبط 2FA عند الطلب.",
    errGeneric: "تعذر إتمام العملية حالياً.",
  },
  ja: {
    title: "Google 2FA セキュリティ",
    subtitle: "Google Authenticator で VIP エリアを保護します（任意）。",
    activeTitle: "二要素認証が有効です",
    activeSub: "新しいログインごとに6桁コードが必要になります。",
    inactiveTitle: "2FA は無効です",
    inactiveSub: "TV画面の会員コードを見られてもログインできないよう保護できます。",
    activateBtn: "Google 2FA を有効化",
    step1: "1. Google Authenticator などで QR コードを読み取ってください：",
    manualKey: "または手動でキーを入力：",
    copied: "コピーしました！",
    copy: "コピー",
    step2: "2. アプリに表示された6桁コードを入力：",
    codePlaceholder: "000 000",
    confirmBtn: "確認して有効化",
    confirming: "確認中…",
    cancelBtn: "キャンセル",
    disablePrompt: "無効にするには現在の6桁コードを入力してください：",
    disableBtn: "2FA を無効化",
    disabling: "処理中…",
    enabledOk: "二要素認証を有効にしました！",
    disabledOk: "二要素認証を無効にしました。",
    recoveryHint: "スマホを紛失した場合はサポートでリセット可能です。",
    errGeneric: "現在処理できません。",
  },
  zh: {
    title: "Google 2FA 安全保护",
    subtitle: "使用 Google Authenticator 保护您的 VIP 会员专区（可选）。",
    activeTitle: "双重验证已开启",
    activeSub: "每次新登录均需输入 6 位动态验证码。",
    inactiveTitle: "未开启 2FA",
    inactiveSub: "增加额外安全保障：即使他人看到电视上的会员码也无法登录。",
    activateBtn: "开启 Google 2FA",
    step1: "1. 使用 Google Authenticator 或 Authy 扫描此二维码：",
    manualKey: "或手动输入密钥：",
    copied: "已复制！",
    copy: "复制",
    step2: "2. 输入验证器中显示的 6 位验证码：",
    codePlaceholder: "000 000",
    confirmBtn: "确认并开启",
    confirming: "验证中…",
    cancelBtn: "取消",
    disablePrompt: "关闭 2FA 请输入当前的 6 位验证码：",
    disableBtn: "关闭 2FA",
    disabling: "关闭中…",
    enabledOk: "双重验证已成功开启！",
    disabledOk: "双重验证已关闭。",
    recoveryHint: "如丢失手机，联系团队即可为您重置 2FA。",
    errGeneric: "暂时无法完成操作。",
  },
  ru: {
    title: "Защита Google 2FA",
    subtitle: "Защитите VIP-кабинет через Google Authenticator (по желанию).",
    activeTitle: "Двухфакторная защита активна",
    activeSub: "При каждом новом входе потребуется 6-значный код.",
    inactiveTitle: "2FA не включена",
    inactiveSub: "Даже если кто-то увидит ваш код участника на ТВ, он не сможет войти.",
    activateBtn: "Включить Google 2FA",
    step1: "1. Отсканируйте QR-код в Google Authenticator или Authy:",
    manualKey: "Или введите ключ вручную:",
    copied: "Скопировано!",
    copy: "Копировать",
    step2: "2. Введите 6-значный код из приложения:",
    codePlaceholder: "000 000",
    confirmBtn: "Подтвердить и включить",
    confirming: "Проверка…",
    cancelBtn: "Отмена",
    disablePrompt: "Чтобы отключить 2FA, введите текущий 6-значный код:",
    disableBtn: "Отключить 2FA",
    disabling: "Отключение…",
    enabledOk: "Двухфакторная защита включена!",
    disabledOk: "Двухфакторная защита отключена.",
    recoveryHint: "Если потеряете телефон, поддержка сбросит 2FA по запросу.",
    errGeneric: "Не удалось выполнить операцию.",
  },
  de: {
    title: "Google 2FA Sicherheit",
    subtitle: "Schütze deinen VIP-Mitgliederbereich mit Google Authenticator (optional).",
    activeTitle: "Zwei-Faktor-Authentifizierung aktiv",
    activeSub: "Ein 6-stelliger Code ist bei jedem neuen Anmelden erforderlich.",
    inactiveTitle: "2FA nicht aktiviert",
    inactiveSub: "Füge zusätzliche Sicherheit hinzu: selbst wenn jemand deinen Mitgliedscode auf deinem Fernseher sieht, kann er sich nicht anmelden.",
    activateBtn: "Google 2FA aktivieren",
    step1: "1. Scanne diesen QR-Code mit Google Authenticator, Apple Passwörter oder Authy:",
    manualKey: "Oder gib den Schlüssel manuell ein:",
    copied: "Kopiert!",
    copy: "Kopieren",
    step2: "2. Gib den 6-stelligen Code ein, der in deiner Authenticator-App angezeigt wird:",
    codePlaceholder: "000 000",
    confirmBtn: "Bestätigen und aktivieren",
    confirming: "Überprüfen…",
    cancelBtn: "Abbrechen",
    disablePrompt: "Um 2FA zu deaktivieren, gib deinen aktuellen 6-stelligen Code ein:",
    disableBtn: "2FA deaktivieren",
    disabling: "Deaktivieren…",
    enabledOk: "Zwei-Faktor-Authentifizierung (2FA) aktiviert!",
    disabledOk: "Zwei-Faktor-Authentifizierung deaktiviert.",
    recoveryHint: "Wenn du dein Telefon verlierst, kann unser Support-Team auf Anfrage deine 2FA zurücksetzen.",
    errGeneric: "Diese Aktion kann gerade nicht abgeschlossen werden.",
  },
  it: {
    title: "Sicurezza Google 2FA",
    subtitle: "Proteggi la tua area membri VIP con Google Authenticator (opzionale).",
    activeTitle: "Autenticazione a due fattori attiva",
    activeSub: "È richiesto un codice di 6 cifre ad ogni nuovo accesso.",
    inactiveTitle: "2FA non abilitato",
    inactiveSub: "Aggiungi ulteriore sicurezza: anche se qualcuno vede il tuo codice membro sulla tua TV, non potrà accedere.",
    activateBtn: "Abilita Google 2FA",
    step1: "1. Scansiona questo codice QR con Google Authenticator, Apple Passwords o Authy:",
    manualKey: "Oppure inserisci manualmente la chiave:",
    copied: "Copiato!",
    copy: "Copia",
    step2: "2. Inserisci il codice di 6 cifre mostrato nella tua app di autenticazione:",
    codePlaceholder: "000 000",
    confirmBtn: "Conferma e abilita",
    confirming: "Verifica…",
    cancelBtn: "Annulla",
    disablePrompt: "Per disabilitare 2FA, inserisci il tuo attuale codice di 6 cifre:",
    disableBtn: "Disabilita 2FA",
    disabling: "Disabilitando…",
    enabledOk: "Autenticazione a due fattori (2FA) abilitata!",
    disabledOk: "Autenticazione a due fattori disabilitata.",
    recoveryHint: "Se perdi il tuo telefono, il nostro team di supporto può reimpostare la tua 2FA su richiesta.",
    errGeneric: "Impossibile completare questa azione in questo momento.",
  },
  nl: {
    title: "Google 2FA Beveiliging",
    subtitle: "Bescherm je VIP-lidgebied met Google Authenticator (optioneel).",
    activeTitle: "Twee-factor-authenticatie actief",
    activeSub: "Een 6-cijferige code is vereist bij elke nieuwe aanmelding.",
    inactiveTitle: "2FA niet ingeschakeld",
    inactiveSub: "Voeg extra beveiliging toe: zelfs als iemand je lidcode op je tv ziet, kan hij zich niet aanmelden.",
    activateBtn: "Schakel Google 2FA in",
    step1: "1. Scan deze QR-code met Google Authenticator, Apple Wachtwoorden of Authy:",
    manualKey: "Of voer de sleutel handmatig in:",
    copied: "Gekopieerd!",
    copy: "Kopiëren",
    step2: "2. Voer de 6-cijferige code in die in je authenticator-app wordt weergegeven:",
    codePlaceholder: "000 000",
    confirmBtn: "Bevestigen en inschakelen",
    confirming: "Verifiëren…",
    cancelBtn: "Annuleren",
    disablePrompt: "Om 2FA uit te schakelen, voer je je huidige 6-cijferige code in:",
    disableBtn: "Schakel 2FA uit",
    disabling: "Uitschakelen…",
    enabledOk: "Twee-factor-authenticatie (2FA) ingeschakeld!",
    disabledOk: "Twee-factor-authenticatie uitgeschakeld.",
    recoveryHint: "Als je je telefoon verliest, kan ons ondersteuningsteam je 2FA op verzoek resetten.",
    errGeneric: "Deze actie kan op dit moment niet worden voltooid.",
  },
  pl: {
    title: "Ochrona Google 2FA",
    subtitle: "Zabezpiecz Strefę Członkowską VIP za pomocą Google Authenticator (opcjonalnie).",
    activeTitle: "Uwierzytelnianie dwuskładnikowe aktywne",
    activeSub: "Przy każdym nowym logowaniu wymagany jest 6-cyfrowy kod.",
    inactiveTitle: "2FA wyłączone",
    inactiveSub: "Dodaj warstwę ochrony: nawet jeśli ktoś zobaczy Twój kod na TV, nie zaloguje się.",
    activateBtn: "Włącz Google 2FA",
    step1: "1. Zeskanuj ten kod QR w Google Authenticator, Apple Passwords lub Authy:",
    manualKey: "Lub wpisz klucz ręcznie:",
    copied: "Skopiowano!",
    copy: "Kopiuj",
    step2: "2. Wpisz 6-cyfrowy kod z aplikacji uwierzytelniającej:",
    codePlaceholder: "000 000",
    confirmBtn: "Potwierdź i włącz",
    confirming: "Weryfikacja…",
    cancelBtn: "Anuluj",
    disablePrompt: "Aby wyłączyć 2FA, wpisz bieżący 6-cyfrowy kod:",
    disableBtn: "Wyłącz 2FA",
    disabling: "Wyłączanie…",
    enabledOk: "Uwierzytelnianie dwuskładnikowe (2FA) włączone!",
    disabledOk: "Uwierzytelnianie dwuskładnikowe wyłączone.",
    recoveryHint: "Jeśli zgubisz telefon, nasz zespół może zresetować 2FA na Twoją prośbę.",
    errGeneric: "Nie można teraz wykonać tej czynności.",
  },
  tr: {
    title: "Google 2FA Güvenliği",
    subtitle: "VIP Üye Alanınızı Google Authenticator ile koruyun (isteğe bağlı).",
    activeTitle: "İki faktörlü doğrulama aktif",
    activeSub: "Her yeni girişte 6 haneli kod istenir.",
    inactiveTitle: "2FA etkin değil",
    inactiveSub: "Ek güvenlik ekleyin: biri TV'nizdeki üye kodunuzu görse bile giriş yapamaz.",
    activateBtn: "Google 2FA'yı etkinleştir",
    step1: "1. Bu QR kodu Google Authenticator, Apple Parolalar veya Authy ile tarayın:",
    manualKey: "Veya anahtarı elle girin:",
    copied: "Kopyalandı!",
    copy: "Kopyala",
    step2: "2. Doğrulama uygulamanızdaki 6 haneli kodu girin:",
    codePlaceholder: "000 000",
    confirmBtn: "Onayla ve etkinleştir",
    confirming: "Doğrulanıyor…",
    cancelBtn: "İptal",
    disablePrompt: "2FA'yı kapatmak için mevcut 6 haneli kodunuzu girin:",
    disableBtn: "2FA'yı kapat",
    disabling: "Kapatılıyor…",
    enabledOk: "İki faktörlü doğrulama (2FA) etkinleştirildi!",
    disabledOk: "İki faktörlü doğrulama kapatıldı.",
    recoveryHint: "Telefonunuzu kaybederseniz destek ekibimiz isteğiniz üzerine 2FA'yı sıfırlayabilir.",
    errGeneric: "Bu işlem şu anda tamamlanamıyor.",
  },
};

export function VipMfaModal({
  open,
  lang,
  onClose,
  onStatusChange,
}: {
  open: boolean;
  lang: PanelLang;
  onClose: () => void;
  onStatusChange?: (enabled: boolean) => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [enrollData, setEnrollData] = useState<{ qr_data_url: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/vip/mfa", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEnabled(Boolean(data.enabled));
        onStatusChange?.(Boolean(data.enabled));
      }
    } catch {
      setError(c.errGeneric);
    } finally {
      setLoading(false);
    }
  }, [c.errGeneric, onStatusChange]);

  useEffect(() => {
    if (open) {
      setEnrollData(null);
      setCode("");
      setDisableCode("");
      setError("");
      setSuccess("");
      void loadStatus();
    }
  }, [open, loadStatus]);

  async function startEnroll() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/vip/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enroll" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || c.errGeneric);
      } else {
        setEnrollData({ qr_data_url: data.qr_data_url, secret: data.secret });
      }
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnroll(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vip/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code: code.replace(/\s+/g, "") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || c.errGeneric);
      } else {
        setEnrollData(null);
        setCode("");
        setEnabled(true);
        onStatusChange?.(true);
        setSuccess(c.enabledOk);
      }
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDisable(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vip/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable", code: disableCode.replace(/\s+/g, "") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || c.errGeneric);
      } else {
        setDisableCode("");
        setEnabled(false);
        onStatusChange?.(false);
        setSuccess(c.disabledOk);
      }
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  async function copySecret() {
    if (!enrollData?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollData.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] border border-white/12 bg-[#0b101d] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-300/10 text-amber-300">
              {enabled ? <ShieldCheck className="h-5 w-5 text-emerald-300" /> : <Shield className="h-5 w-5" />}
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">{c.title}</h2>
              <p className="text-xs text-[#8e9bb5]">{c.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {success && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
              <span>{success}</span>
            </div>
          )}
          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
            </div>
          ) : enabled ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.07] p-4">
                <p className="text-sm font-semibold text-emerald-200">{c.activeTitle}</p>
                <p className="mt-1 text-xs text-[#a8bcd6]">{c.activeSub}</p>
              </div>
              <form onSubmit={confirmDisable} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-xs text-[#c5d9e8]">{c.disablePrompt}</p>
                <input
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/[^\d\s]/g, ""))}
                  placeholder={c.codePlaceholder}
                  dir="ltr"
                  className="mac-mono w-full rounded-xl border border-white/12 bg-black/30 px-4 py-2.5 text-center text-lg tracking-[0.25em] text-white outline-none focus:border-rose-400/60"
                />
                <button
                  type="submit"
                  disabled={busy || disableCode.replace(/\s+/g, "").length !== 6}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-45"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  {busy ? c.disabling : c.disableBtn}
                </button>
              </form>
            </div>
          ) : enrollData ? (
            <form onSubmit={confirmEnroll} className="space-y-4">
              <p className="text-xs leading-relaxed text-[#c5d9e8]">{c.step1}</p>
              <div className="flex justify-center">
                <div className="overflow-hidden rounded-2xl border border-white/15 bg-white p-2.5">
                  <img
                    src={enrollData.qr_data_url}
                    alt="QR Code Google Authenticator"
                    className="h-48 w-48"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <p className="text-[11px] text-[#8e9bb5]">{c.manualKey}</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="mac-mono break-all text-xs font-semibold text-amber-200" dir="ltr">
                    {enrollData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copySecret()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-white/15"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                    {copied ? c.copied : c.copy}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs text-[#c5d9e8]">{c.step2}</p>
                <input
                  required
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, ""))}
                  placeholder={c.codePlaceholder}
                  dir="ltr"
                  className="mac-mono w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-center text-xl tracking-[0.3em] text-white outline-none focus:border-amber-300/70"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busy || code.replace(/\s+/g, "").length !== 6}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-45"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                  {busy ? c.confirming : c.confirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setEnrollData(null)}
                  className="rounded-full px-4 py-2.5 text-xs text-[#8e9bb5] hover:text-white"
                >
                  {c.cancelBtn}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-sm font-semibold text-white">{c.inactiveTitle}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#8e9bb5]">{c.inactiveSub}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void startEnroll()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
                {c.activateBtn}
              </button>
              <p className="text-[11px] text-[#6e7e99]">{c.recoveryHint}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

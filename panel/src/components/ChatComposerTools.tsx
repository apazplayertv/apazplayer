"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, FileText, Mic, Send, Smile, Square, Trash2, X } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { formatFileSize } from "@/lib/support-attachments";

const SPEECH_LOCALE: Record<PanelLang, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  pt: "pt-PT",
  ar: "ar-SA",
  ja: "ja-JP",
  zh: "zh-CN",
  ru: "ru-RU",
  de: "de-DE",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  tr: "tr-TR",
};

const LABELS: Record<
  PanelLang,
  {
    startVoice: string;
    stopVoice: string;
    listening: string;
    voiceUnsupported: string;
    voiceDenied: string;
    emojiTitle: string;
    removeFile: string;
  }
> = {
  fr: {
    startVoice: "Dicter un message vocal",
    stopVoice: "Arrêter la dictée",
    listening: "Écoute en cours… parlez",
    voiceUnsupported: "La dictée vocale n'est pas disponible sur ce navigateur.",
    voiceDenied: "Accès au micro refusé. Autorisez le micro dans votre navigateur.",
    emojiTitle: "Ajouter un emoji",
    removeFile: "Retirer",
  },
  en: {
    startVoice: "Dictate voice message",
    stopVoice: "Stop dictation",
    listening: "Listening… speak now",
    voiceUnsupported: "Voice dictation is not supported on this browser.",
    voiceDenied: "Microphone permission denied. Please allow mic access.",
    emojiTitle: "Add emoji",
    removeFile: "Remove",
  },
  es: {
    startVoice: "Dictar mensaje de voz",
    stopVoice: "Detener dictado",
    listening: "Escuchando… habla ahora",
    voiceUnsupported: "El dictado por voz no está disponible en este navegador.",
    voiceDenied: "Permiso de micrófono denegado.",
    emojiTitle: "Añadir emoji",
    removeFile: "Quitar",
  },
  pt: {
    startVoice: "Ditar mensagem de voz",
    stopVoice: "Parar ditado",
    listening: "Ouvindo… pode falar",
    voiceUnsupported: "O ditado por voz não é suportado neste navegador.",
    voiceDenied: "Permissão do microfone negada.",
    emojiTitle: "Adicionar emoji",
    removeFile: "Remover",
  },
  ar: {
    startVoice: "إملاء رسالة صوتية",
    stopVoice: "إيقاف الإملاء",
    listening: "جارٍ الاستماع… تحدث الآن",
    voiceUnsupported: "الإملاء الصوتي غير مدعوم في هذا المتصفح.",
    voiceDenied: "تم رفض إذن الميكروفون.",
    emojiTitle: "إضافة رمز تعبيري",
    removeFile: "إزالة",
  },
  ja: {
    startVoice: "音声入力を開始",
    stopVoice: "音声入力を停止",
    listening: "聞き取り中… 話してください",
    voiceUnsupported: "このブラウザでは音声入力に対応していません。",
    voiceDenied: "マイクへのアクセスが拒否されました。",
    emojiTitle: "絵文字を追加",
    removeFile: "削除",
  },
  zh: {
    startVoice: "语音输入转文字",
    stopVoice: "停止语音输入",
    listening: "正在聆听…请说话",
    voiceUnsupported: "当前浏览器不支持语音输入。",
    voiceDenied: "麦克风权限被拒绝。",
    emojiTitle: "添加表情",
    removeFile: "移除",
  },
  ru: {
    startVoice: "Голосовой ввод",
    stopVoice: "Остановить запись",
    listening: "Слушаю… говорите",
    voiceUnsupported: "Голосовой ввод не поддерживается в этом браузере.",
    voiceDenied: "Доступ к микрофону запрещён.",
    emojiTitle: "Добавить эмодзи",
    removeFile: "Удалить",
  },
  de: {
    startVoice: "Diktiere Sprachnachricht",
    stopVoice: "Diktat stoppen",
    listening: "Höre zu… sprich jetzt",
    voiceUnsupported: "Sprachdiktat wird in diesem Browser nicht unterstützt.",
    voiceDenied: "Mikrofonberechtigung verweigert. Bitte erlaube den Mikrofonzugriff.",
    emojiTitle: "Emoji hinzufügen",
    removeFile: "Entfernen",
  },
  it: {
    startVoice: "Dichiara messaggio vocale",
    stopVoice: "Ferma la dettatura",
    listening: "In ascolto… parla ora",
    voiceUnsupported: "La dettatura vocale non è supportata su questo browser.",
    voiceDenied: "Autorizzazione al microfono negata. Per favore consenti l'accesso al microfono.",
    emojiTitle: "Aggiungi emoji",
    removeFile: "Rimuovi",
  },
  nl: {
    startVoice: "Dicteer spraakbericht",
    stopVoice: "Stop dictatie",
    listening: "Aan het luisteren… spreek nu",
    voiceUnsupported: "Spraakdictatie wordt niet ondersteund in deze browser.",
    voiceDenied: "Microfoon toestemming geweigerd. Sta alsjeblieft microfoon toegang toe.",
    emojiTitle: "Voeg emoji toe",
    removeFile: "Verwijderen",
  },
  pl: {
    startVoice: "Dyktuj wiadomość głosową",
    stopVoice: "Zatrzymaj dyktowanie",
    listening: "Słucham… mów teraz",
    voiceUnsupported: "Dyktowanie głosowe nie jest obsługiwane w tej przeglądarce.",
    voiceDenied: "Odmówiono dostępu do mikrofonu. Zezwól na użycie mikrofonu.",
    emojiTitle: "Dodaj emoji",
    removeFile: "Usuń",
  },
  tr: {
    startVoice: "Sesli mesaj dikte et",
    stopVoice: "Dikteyi durdur",
    listening: "Dinleniyor… şimdi konuşun",
    voiceUnsupported: "Sesle yazma bu tarayıcıda desteklenmiyor.",
    voiceDenied: "Mikrofon izni reddedildi. Lütfen mikrofon erişimine izin verin.",
    emojiTitle: "Emoji ekle",
    removeFile: "Kaldır",
  },
};

const EMOJI_GROUPS: Array<{ id: string; icon: string; items: string[] }> = [
  {
    id: "faces",
    icon: "😊",
    items: [
      "😊", "😁", "😂", "🤣", "😉", "😍", "🥰", "😎",
      "🙂", "😌", "🤔", "😅", "😮", "😢", "😤", "🙏",
    ],
  },
  {
    id: "gestures",
    icon: "👍",
    items: [
      "👍", "👌", "👏", "🙌", "🤝", "💪", "✌️", "👋",
      "🫶", "❤️", "🔥", "⭐", "✨", "🎉", "💯", "✅",
    ],
  },
  {
    id: "tech",
    icon: "📺",
    items: [
      "📺", "🎬", "🎮", "📱", "💻", "🖥️", "📡", "🔌",
      "⚙️", "🔑", "📎", "📷", "⚠️", "❌", "❓", "💬",
    ],
  },
];

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [alt: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function VoiceDictationButton({
  lang,
  disabled,
  onTranscript,
  onListeningChange,
  onInterimChange,
  onError,
  size = "md",
  icon = "waves",
  title,
}: {
  lang: PanelLang;
  disabled?: boolean;
  onTranscript: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  onInterimChange?: (interim: string) => void;
  onError?: (message: string) => void;
  size?: "sm" | "md";
  icon?: "mic" | "waves";
  title?: string;
}) {
  const t = LABELS[lang] || LABELS.fr;
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  const onListeningRef = useRef(onListeningChange);
  const onInterimRef = useRef(onInterimChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onListeningRef.current = onListeningChange;
    onInterimRef.current = onInterimChange;
    onErrorRef.current = onError;
  }, [onTranscript, onListeningChange, onInterimChange, onError]);

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    };
  }, []);

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setListening(false);
    onListeningRef.current?.(false);
    onInterimRef.current?.("");
  }

  function toggleListening() {
    if (disabled) return;
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onErrorRef.current?.(t.voiceUnsupported);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = SPEECH_LOCALE[lang] || "fr-FR";
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res?.[0]?.transcript || "";
          if (res.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }
        onInterimRef.current?.(interimChunk.trim());
        if (finalChunk.trim()) {
          onTranscriptRef.current(finalChunk.trim());
        }
      };

      rec.onerror = (event) => {
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          onErrorRef.current?.(t.voiceDenied);
        }
        stopListening();
      };

      rec.onend = () => {
        recognitionRef.current = null;
        setListening(false);
        onListeningRef.current?.(false);
        onInterimRef.current?.("");
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      onListeningRef.current?.(true);
      onInterimRef.current?.("");
    } catch {
      onErrorRef.current?.(t.voiceUnsupported);
      stopListening();
    }
  }

  if (!supported) return null;

  const sizeClass = size === "sm" ? "h-9 w-9 rounded-xl" : "h-11 w-11 rounded-2xl sm:h-10 sm:w-10";
  const idleTitle = title || t.startVoice;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={toggleListening}
      title={listening ? t.stopVoice : idleTitle}
      aria-label={listening ? t.stopVoice : idleTitle}
      className={`relative inline-flex shrink-0 items-center justify-center border transition disabled:opacity-40 ${sizeClass} ${
        listening
          ? "border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
          : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
      }`}
    >
      {listening && (
        <span className="pointer-events-none absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
        </span>
      )}
      {listening ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : icon === "mic" ? (
        <Mic className="h-4 w-4" />
      ) : (
        <AudioLines className="h-4 w-4" />
      )}
    </button>
  );
}

export function VoiceListeningPill({
  lang,
  interim,
}: {
  lang: PanelLang;
  interim?: string;
}) {
  const t = LABELS[lang] || LABELS.fr;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3 py-1.5 text-xs text-rose-100">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-400" />
      </span>
      <span className="truncate font-medium">
        {interim ? `« ${interim} »` : t.listening}
      </span>
    </div>
  );
}

export function EmojiPickerButton({
  lang,
  disabled,
  onSelect,
  size = "md",
  align = "left",
}: {
  lang: PanelLang;
  disabled?: boolean;
  onSelect: (emoji: string) => void;
  size?: "sm" | "md";
  align?: "left" | "right";
}) {
  const t = LABELS[lang] || LABELS.fr;
  const [open, setOpen] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const sizeClass = size === "sm" ? "h-9 w-9 rounded-xl" : "h-11 w-11 rounded-2xl sm:h-10 sm:w-10";
  const activeGroup = EMOJI_GROUPS[groupIdx] || EMOJI_GROUPS[0];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title={t.emojiTitle}
        aria-label={t.emojiTitle}
        className={`inline-flex items-center justify-center border transition disabled:opacity-40 ${sizeClass} ${
          open
            ? "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#7dede5]"
            : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
        }`}
      >
        <Smile className="h-4 w-4" />
      </button>

      {open && (
        <div
          className={`absolute bottom-full z-40 mb-2 w-64 rounded-2xl border border-white/15 bg-[#0b1220]/95 p-2.5 shadow-2xl backdrop-blur-2xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-2 flex items-center gap-1 border-b border-white/10 pb-1.5">
            {EMOJI_GROUPS.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupIdx(idx)}
                className={`flex h-7 flex-1 items-center justify-center rounded-lg text-sm transition ${
                  idx === groupIdx ? "bg-white/15" : "opacity-65 hover:bg-white/10 hover:opacity-100"
                }`}
              >
                {g.icon}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {activeGroup.items.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onSelect(emoji);
                  setOpen(false);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-base transition hover:scale-110 hover:bg-white/12 active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function DraftFilesStrip({
  files,
  lang,
  onRemove,
}: {
  files: File[];
  lang: PanelLang;
  onRemove: (index: number) => void;
}) {
  const t = LABELS[lang] || LABELS.fr;
  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        isImage: file.type.startsWith("image/"),
        url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      for (const p of previews) {
        if (p.url) URL.revokeObjectURL(p.url);
      }
    };
  }, [previews]);

  if (files.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {previews.map((item, idx) => (
        <div
          key={`${item.file.name}-${item.file.size}-${idx}`}
          className="inline-flex max-w-full items-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-white"
        >
          {item.isImage && item.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.url}
              alt={item.file.name}
              className="h-7 w-7 rounded-md object-cover"
            />
          ) : item.file.type.startsWith("audio/") ? (
            <Mic className="h-4 w-4 shrink-0 text-rose-300" />
          ) : (
            <FileText className="h-4 w-4 shrink-0 text-[#7dede5]" />
          )}
          <span className="max-w-[140px] truncate">{item.file.name}</span>
          <span className="shrink-0 text-[10px] text-[#8e9bb5]">
            {formatFileSize(item.file.size)}
          </span>
          <button
            type="button"
            onClick={() => onRemove(idx)}
            className="rounded-md p-0.5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
            aria-label={t.removeFile}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}

const VOICE_RECORDER_LABELS: Record<
  PanelLang,
  {
    record: string;
    recording: string;
    cancel: string;
    send: string;
    attach: string;
    unsupported: string;
    denied: string;
    tooShort: string;
  }
> = {
  fr: {
    record: "Envoyer un message vocal",
    recording: "Enregistrement",
    cancel: "Annuler",
    send: "Envoyer le vocal",
    attach: "Joindre le vocal",
    unsupported: "L'enregistrement vocal n'est pas disponible sur ce navigateur.",
    denied: "Accès au micro refusé. Autorisez le micro dans votre navigateur.",
    tooShort: "Enregistrement trop court.",
  },
  en: {
    record: "Send a voice message",
    recording: "Recording",
    cancel: "Cancel",
    send: "Send voice",
    attach: "Attach voice",
    unsupported: "Voice recording is not supported on this browser.",
    denied: "Microphone permission denied. Please allow mic access.",
    tooShort: "Recording too short.",
  },
  es: {
    record: "Enviar mensaje de voz",
    recording: "Grabando",
    cancel: "Cancelar",
    send: "Enviar audio",
    attach: "Adjuntar audio",
    unsupported: "La grabación de voz no está disponible en este navegador.",
    denied: "Permiso de micrófono denegado.",
    tooShort: "Grabación demasiado corta.",
  },
  pt: {
    record: "Enviar mensagem de voz",
    recording: "Gravando",
    cancel: "Cancelar",
    send: "Enviar áudio",
    attach: "Anexar áudio",
    unsupported: "A gravação de voz não é suportada neste navegador.",
    denied: "Permissão do microfone negada.",
    tooShort: "Gravação muito curta.",
  },
  ar: {
    record: "إرسال رسالة صوتية",
    recording: "جارٍ التسجيل",
    cancel: "إلغاء",
    send: "إرسال الصوت",
    attach: "إرفاق الصوت",
    unsupported: "تسجيل الصوت غير مدعوم في هذا المتصفح.",
    denied: "تم رفض إذن الميكروفون.",
    tooShort: "التسجيل قصير جداً.",
  },
  ja: {
    record: "音声メッセージを送信",
    recording: "録音中",
    cancel: "キャンセル",
    send: "音声を送信",
    attach: "音声を添付",
    unsupported: "このブラウザでは音声録音に対応していません。",
    denied: "マイクへのアクセスが拒否されました。",
    tooShort: "録音が短すぎます。",
  },
  zh: {
    record: "发送语音消息",
    recording: "录音中",
    cancel: "取消",
    send: "发送语音",
    attach: "附加语音",
    unsupported: "当前浏览器不支持语音录制。",
    denied: "麦克风权限被拒绝。",
    tooShort: "录音时间太短。",
  },
  ru: {
    record: "Отправить голосовое сообщение",
    recording: "Запись",
    cancel: "Отменить",
    send: "Отправить аудио",
    attach: "Прикрепить аудио",
    unsupported: "Запись голоса не поддерживается в этом браузере.",
    denied: "Доступ к микрофону запрещён.",
    tooShort: "Запись слишком короткая.",
  },
  de: {
    record: "Sprachnachricht senden",
    recording: "Aufnahme",
    cancel: "Abbrechen",
    send: "Audio senden",
    attach: "Audio anhängen",
    unsupported: "Sprachaufnahme wird in diesem Browser nicht unterstützt.",
    denied: "Mikrofonberechtigung verweigert.",
    tooShort: "Aufnahme zu kurz.",
  },
  it: {
    record: "Invia messaggio vocale",
    recording: "Registrazione",
    cancel: "Annulla",
    send: "Invia audio",
    attach: "Allega audio",
    unsupported: "La registrazione vocale non è supportata su questo browser.",
    denied: "Autorizzazione al microfono negata.",
    tooShort: "Registrazione troppo breve.",
  },
  nl: {
    record: "Spraakbericht verzenden",
    recording: "Opnemen",
    cancel: "Annuleren",
    send: "Audio verzenden",
    attach: "Audio bijvoegen",
    unsupported: "Spraakopname wordt niet ondersteund in deze browser.",
    denied: "Microfoontoestemming geweigerd.",
    tooShort: "Opname te kort.",
  },
  pl: {
    record: "Wyślij wiadomość głosową",
    recording: "Nagrywanie",
    cancel: "Anuluj",
    send: "Wyślij audio",
    attach: "Dołącz audio",
    unsupported: "Nagrywanie głosu nie jest obsługiwane w tej przeglądarce.",
    denied: "Odmówiono dostępu do mikrofonu.",
    tooShort: "Nagranie jest za krótkie.",
  },
  tr: {
    record: "Sesli mesaj gönder",
    recording: "Kaydediliyor",
    cancel: "İptal",
    send: "Ses gönder",
    attach: "Ses ekle",
    unsupported: "Ses kaydı bu tarayıcıda desteklenmiyor.",
    denied: "Mikrofon izni reddedildi.",
    tooShort: "Kayıt çok kısa.",
  },
};

const MAX_RECORD_SECONDS = 300; // 5 minutes

function pickRecordingMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "audio/webm", ext: "webm" };
  }
  const candidates: Array<{ mimeType: string; ext: string }> = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4", ext: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
    { mimeType: "audio/ogg", ext: "ogg" },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // ignore
    }
  }
  return { mimeType: "", ext: "webm" };
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function VoiceRecorderButton({
  lang,
  disabled,
  onRecorded,
  onRecordingChange,
  onError,
  actionLabel = "send",
  size = "md",
}: {
  lang: PanelLang;
  disabled?: boolean;
  onRecorded: (file: File) => void | Promise<void>;
  onRecordingChange?: (recording: boolean) => void;
  onError?: (message: string) => void;
  actionLabel?: "send" | "attach";
  size?: "sm" | "md";
}) {
  const t = VOICE_RECORDER_LABELS[lang] || VOICE_RECORDER_LABELS.fr;
  const [supported, setSupported] = useState(true);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const discardRef = useRef(false);
  const startedAtRef = useRef(0);
  const chosenRef = useRef<{ mimeType: string; ext: string }>({ mimeType: "audio/webm", ext: "webm" });
  const onRecordedRef = useRef(onRecorded);
  const onRecordingChangeRef = useRef(onRecordingChange);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onRecordedRef.current = onRecorded;
    onRecordingChangeRef.current = onRecordingChange;
    onErrorRef.current = onError;
  }, [onRecorded, onRecordingChange, onError]);

  const cleanupMedia = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";
    setSupported(ok);
    return () => {
      discardRef.current = true;
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      cleanupMedia();
    };
  }, []);

  async function startRecording() {
    if (disabled || recording) return;
    if (!supported) {
      onErrorRef.current?.(t.unsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      discardRef.current = false;

      const chosen = pickRecordingMime();
      chosenRef.current = chosen;
      const options = chosen.mimeType ? { mimeType: chosen.mimeType } : undefined;
      const recorder = options ? new MediaRecorder(stream, options) : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const shouldDiscard = discardRef.current;
        const durationMs = Date.now() - startedAtRef.current;
        const mime = recorder.mimeType || chosenRef.current.mimeType || "audio/webm";
        const baseMime = mime.split(";")[0].trim() || "audio/webm";
        const ext = baseMime.includes("mp4")
          ? "m4a"
          : baseMime.includes("ogg")
            ? "ogg"
            : baseMime.includes("wav")
              ? "wav"
              : chosenRef.current.ext || "webm";
        const blob = new Blob(chunksRef.current, { type: baseMime });
        chunksRef.current = [];
        cleanupMedia();
        setRecording(false);
        setElapsed(0);
        onRecordingChangeRef.current?.(false);

        if (shouldDiscard) return;
        if (blob.size < 256 || durationMs < 400) {
          onErrorRef.current?.(t.tooShort);
          return;
        }
        const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
        const file = new File([blob], `vocal-${stamp}.${ext}`, { type: baseMime });
        void onRecordedRef.current(file);
      };

      recorder.onerror = () => {
        discardRef.current = true;
        cleanupMedia();
        setRecording(false);
        setElapsed(0);
        onRecordingChangeRef.current?.(false);
        onErrorRef.current?.(t.unsupported);
      };

      recorderRef.current = recorder;
      startedAtRef.current = Date.now();
      recorder.start(250);
      setRecording(true);
      setElapsed(0);
      onRecordingChangeRef.current?.(true);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsed(secs);
        if (secs >= MAX_RECORD_SECONDS) {
          stopAndKeep();
        }
      }, 250);
    } catch {
      cleanupMedia();
      setRecording(false);
      setElapsed(0);
      onRecordingChangeRef.current?.(false);
      onErrorRef.current?.(t.denied);
    }
  }

  function stopAndKeep() {
    discardRef.current = false;
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      } else {
        cleanupMedia();
        setRecording(false);
        setElapsed(0);
        onRecordingChangeRef.current?.(false);
      }
    } catch {
      cleanupMedia();
      setRecording(false);
      setElapsed(0);
      onRecordingChangeRef.current?.(false);
    }
  }

  function cancelRecording() {
    discardRef.current = true;
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      } else {
        cleanupMedia();
        setRecording(false);
        setElapsed(0);
        onRecordingChangeRef.current?.(false);
      }
    } catch {
      cleanupMedia();
      setRecording(false);
      setElapsed(0);
      onRecordingChangeRef.current?.(false);
    }
  }

  if (!supported) return null;

  if (recording) {
    return (
      <div className="inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl border border-rose-400/45 bg-rose-500/15 px-2.5 text-rose-100">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
        </span>
        <span className="text-xs font-semibold tabular-nums">{formatTimer(elapsed)}</span>
        <button
          type="button"
          onClick={cancelRecording}
          title={t.cancel}
          aria-label={t.cancel}
          className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-white/10 text-rose-200 transition hover:bg-rose-500/30 hover:text-white"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={stopAndKeep}
          title={actionLabel === "attach" ? t.attach : t.send}
          aria-label={actionLabel === "attach" ? t.attach : t.send}
          className="inline-flex h-7 items-center gap-1 rounded-xl bg-rose-500 px-2.5 text-[11px] font-bold text-white transition hover:bg-rose-400"
        >
          {actionLabel === "attach" ? (
            <>
              <Square className="h-2.5 w-2.5 fill-current" />
              <span className="hidden sm:inline">{t.attach}</span>
            </>
          ) : (
            <>
              <Send className="h-3 w-3" />
              <span className="hidden sm:inline">{t.send}</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const sizeClass = size === "sm" ? "h-9 w-9 rounded-xl" : "h-11 w-11 rounded-2xl sm:h-10 sm:w-10";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => void startRecording()}
      title={t.record}
      aria-label={t.record}
      className={`inline-flex shrink-0 items-center justify-center border border-white/12 bg-white/[0.04] text-[#c5d9e8] transition hover:border-rose-400/40 hover:bg-rose-500/12 hover:text-rose-200 disabled:opacity-40 ${sizeClass}`}
    >
      <Mic className="h-4 w-4" />
    </button>
  );
}

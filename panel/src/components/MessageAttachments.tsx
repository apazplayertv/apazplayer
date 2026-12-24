"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, Mic, Pause, Play, X } from "lucide-react";
import {
  formatFileSize,
  getAttachmentUrl,
  isAudioAttachment,
  isImageAttachment,
  type MessageAttachment,
} from "@/lib/support-attachments";

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function VoiceMessagePlayer({
  url,
  name,
  size,
  lightBubble = false,
}: {
  url: string;
  name: string;
  size: number;
  lightBubble?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
  }, [playbackRate]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      setLoadError(false);
      void el.play().catch(() => {
        setLoadError(true);
        setPlaying(false);
      });
    }
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const el = audioRef.current;
    const next = Number(e.target.value);
    if (!el || !Number.isFinite(next)) return;
    el.currentTime = next;
    setCurrentTime(next);
  }

  function cycleSpeed() {
    setPlaybackRate((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  }

  const effectiveDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const progress = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      className={`flex min-w-[210px] max-w-[300px] items-center gap-2.5 rounded-xl border px-2.5 py-2 ${
        lightBubble
          ? "border-black/10 bg-black/[0.06] text-[#060911]"
          : "border-white/12 bg-black/30 text-white"
      }`}
    >
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onDurationChange={(e) => {
          if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onError={() => setLoadError(true)}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause" : "Écouter"}
        title={name}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
          lightBubble
            ? "bg-[#060911] text-white hover:bg-[#060911]/85"
            : "bg-[#7dede5] text-[#04121b] hover:bg-[#9af5ee]"
        }`}
      >
        {playing ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        )}
      </button>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="relative flex h-4 items-center">
          <div
            className={`h-1.5 w-full overflow-hidden rounded-full ${
              lightBubble ? "bg-black/15" : "bg-white/20"
            }`}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${
                lightBubble ? "bg-[#060911]" : "bg-[#7dede5]"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={effectiveDuration || 1}
            step={0.1}
            value={Math.min(currentTime, effectiveDuration || 1)}
            onChange={handleSeek}
            disabled={effectiveDuration <= 0}
            aria-label="Position de lecture audio"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums opacity-75">
          <span className="inline-flex items-center gap-1">
            <Mic className="h-2.5 w-2.5 shrink-0" />
            {loadError
              ? "Audio indisponible"
              : `${formatAudioTime(currentTime)}${effectiveDuration > 0 ? ` / ${formatAudioTime(effectiveDuration)}` : ` · ${formatFileSize(size)}`}`}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            title="Vitesse de lecture"
            className={`rounded px-1 py-0.5 text-[9.5px] font-bold transition ${
              lightBubble
                ? "bg-black/10 hover:bg-black/20"
                : "bg-white/10 hover:bg-white/20"
            }`}
          >
            {playbackRate}×
          </button>
        </div>
      </div>
    </div>
  );
}

export function MessageAttachmentsView({
  attachments,
  lightBubble = false,
}: {
  attachments: MessageAttachment[];
  lightBubble?: boolean;
}) {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      {attachments.map((att) => {
        const url = getAttachmentUrl(att);
        const downloadUrl = `${url}?download=1`;
        if (isImageAttachment(att)) {
          return (
            <a
              key={att.id || att.path}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative block overflow-hidden rounded-xl border border-white/15 bg-black/30"
            >
              <img
                src={url}
                alt={att.name}
                className="max-h-56 w-auto max-w-full object-contain transition duration-300 group-hover:scale-[1.02]"
              />
              <div className="flex items-center justify-between gap-2 bg-black/55 px-2.5 py-1.5 text-[10px] text-white/90 backdrop-blur-sm">
                <span className="truncate">{att.name}</span>
                <span className="shrink-0 opacity-75">{formatFileSize(att.size)}</span>
              </div>
            </a>
          );
        }

        if (isAudioAttachment(att)) {
          return (
            <VoiceMessagePlayer
              key={att.id || att.path}
              url={url}
              name={att.name}
              size={att.size}
              lightBubble={lightBubble}
            />
          );
        }

        return (
          <a
            key={att.id || att.path}
            href={downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
              lightBubble
                ? "border-black/10 bg-black/[0.06] text-[#060911] hover:bg-black/[0.12]"
                : "border-white/12 bg-black/30 text-white hover:border-white/25 hover:bg-black/45"
            }`}
          >
            <FileText className="h-4 w-4 shrink-0 opacity-80" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{att.name}</div>
              <div className="text-[10px] opacity-65">{formatFileSize(att.size)}</div>
            </div>
            <Download className="h-3.5 w-3.5 shrink-0 opacity-75" />
          </a>
        );
      })}
    </div>
  );
}

export function PendingAttachmentsStrip({
  attachments,
  onRemove,
}: {
  attachments: MessageAttachment[];
  onRemove: (id: string) => void;
}) {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map((att) => {
        const isAudio = isAudioAttachment(att);
        return (
          <span
            key={att.id}
            className="inline-flex max-w-full items-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-white"
          >
            {isAudio ? (
              <Mic className="h-3.5 w-3.5 shrink-0 text-rose-300" />
            ) : (
              <FileText className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
            )}
            <span className="max-w-[180px] truncate">{att.name}</span>
            <span className="shrink-0 text-[10px] text-[#8e9bb5]">
              {formatFileSize(att.size)}
            </span>
            <button
              type="button"
              onClick={() => onRemove(att.id)}
              className="rounded-md p-0.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
              aria-label="Retirer la pièce jointe"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        );
      })}
    </div>
  );
}

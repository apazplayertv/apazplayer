"use client";

import { Download, FileText, X } from "lucide-react";
import {
  formatFileSize,
  getAttachmentUrl,
  isImageAttachment,
  type MessageAttachment,
} from "@/lib/support-attachments";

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
      {attachments.map((att) => (
        <span
          key={att.id}
          className="inline-flex max-w-full items-center gap-2 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-[11px] text-white"
        >
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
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
      ))}
    </div>
  );
}

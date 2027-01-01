"use client";

import React from "react";
import { Check, CheckCheck, Clock, AlertCircle, Trash2 } from "lucide-react";
import type { MessageItem } from "@/lib/types";
import { formatMessageTime } from "@/lib/format";
import { splitTextWithLinks } from "@/lib/link-utils";
import { useSignedUrl } from "@/hooks/useSignedUrl";
import { VoicePlayer } from "./VoicePlayer";
import { LinkPreviewCard } from "./LinkPreviewCard";
import { FileAttachmentCard } from "./FileAttachmentCard";
import { Spinner } from "@/components/ui/Spinner";

interface MessageBubbleProps {
  message: MessageItem;
  isMine: boolean;
  showTail: boolean;
  onOpenMedia: (media: { type: "image" | "video"; url: string; title?: string }) => void;
  onDelete?: (messageId: string) => void;
}

export function MessageBubble({
  message,
  isMine,
  showTail,
  onOpenMedia,
  onDelete,
}: MessageBubbleProps) {
  const needsSignedUrl =
    message.type === "voice" ||
    message.type === "image" ||
    message.type === "video" ||
    message.type === "file";

  const { url: resolvedUrl, loading: urlLoading } = useSignedUrl(
    needsSignedUrl ? message.file_bucket : null,
    needsSignedUrl ? message.file_path : null,
    needsSignedUrl ? message.file_url : null,
    message._localUrl
  );

  const renderTextWithLinks = (text: string) => {
    const parts = splitTextWithLinks(text);
    return (
      <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed">
        {parts.map((part, idx) =>
          part.type === "link" ? (
            <a
              key={idx}
              href={part.value}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-block underline decoration-lime-700/50 dark:decoration-lime-300/60 underline-offset-2 hover:opacity-80 break-all text-[var(--accent)] font-medium"
            >
              {part.value}
            </a>
          ) : (
            <React.Fragment key={idx}>{part.value}</React.Fragment>
          )
        )}
      </p>
    );
  };

  const bubbleColors = isMine
    ? "bg-[var(--bubble-out)] text-[var(--bubble-out-text)] border border-lime-600/10 dark:border-lime-400/15"
    : "bg-[var(--bubble-in)] text-[var(--bubble-in-text)] border border-[var(--border-subtle)]";

  const tailRadius = isMine
    ? showTail
      ? "rounded-2xl rounded-es-md"
      : "rounded-2xl"
    : showTail
    ? "rounded-2xl rounded-ee-md"
    : "rounded-2xl";

  return (
    <div
      className={`group flex items-end gap-1.5 animate-message-in ${
        isMine ? "justify-start" : "justify-end"
      }`}
    >
      {/* في RTL: justify-start = يمين (رسائلي)، justify-end = يسار (رسائل الطرف الآخر) */}
      <div className={`relative max-w-[85%] sm:max-w-[70%] md:max-w-[62%] ${bubbleColors} ${tailRadius} px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.04)]`}>
        {message.type === "voice" && (
          <VoicePlayer
            src={resolvedUrl}
            durationHint={message.audio_duration}
            seed={message.id}
            isMine={isMine}
            loading={urlLoading || message._pending}
          />
        )}

        {message.type === "image" && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() =>
                resolvedUrl &&
                onOpenMedia({
                  type: "image",
                  url: resolvedUrl,
                  title: message.file_name ?? "صورة",
                })
              }
              className="block overflow-hidden rounded-xl bg-black/5 max-w-[300px] sm:max-w-[340px] cursor-pointer"
            >
              {resolvedUrl ? (
                <img
                  src={resolvedUrl}
                  alt={message.content ?? message.file_name ?? "صورة"}
                  className="max-h-72 w-full object-cover hover:scale-[1.01] transition"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-44 w-56 items-center justify-center text-[var(--accent)]">
                  <Spinner className="h-5 w-5" />
                </div>
              )}
            </button>
            {message.content && renderTextWithLinks(message.content)}
          </div>
        )}

        {message.type === "video" && (
          <div className="space-y-1.5">
            <div className="overflow-hidden rounded-xl bg-black/90 max-w-[300px] sm:max-w-[340px]">
              {resolvedUrl ? (
                <video
                  src={resolvedUrl}
                  controls
                  preload="metadata"
                  className="max-h-72 w-full"
                />
              ) : (
                <div className="flex h-44 w-60 items-center justify-center text-white">
                  <Spinner className="h-5 w-5" />
                </div>
              )}
            </div>
            {message.content && renderTextWithLinks(message.content)}
          </div>
        )}

        {message.type === "file" && (
          <div className="space-y-1.5">
            <FileAttachmentCard
              fileName={message.file_name ?? "ملف مرفق"}
              fileSize={message.file_size}
              mimeType={message.mime_type}
              url={resolvedUrl}
              loading={urlLoading || message._pending}
            />
            {message.content && renderTextWithLinks(message.content)}
          </div>
        )}

        {message.type === "link" && (
          <div className="space-y-2">
            {message.content && renderTextWithLinks(message.content)}
            {message.link_preview && <LinkPreviewCard preview={message.link_preview} />}
          </div>
        )}

        {message.type === "text" && message.content && (
          <div className="space-y-2">
            {renderTextWithLinks(message.content)}
            {message.link_preview && <LinkPreviewCard preview={message.link_preview} />}
          </div>
        )}

        {/* التوقيت وحالة الإرسال/القراءة */}
        <div
          className={`mt-1 flex items-center gap-1 text-[10.5px] leading-none ${
            isMine ? "justify-end text-lime-900/60 dark:text-lime-100/65" : "justify-end text-[var(--text-muted)]"
          }`}
        >
          <span className="tabular-nums">{formatMessageTime(message.created_at)}</span>
          {isMine && (
            <>
              {message._failed ? (
                <span className="inline-flex items-center gap-0.5 text-rose-600" title="فشل الإرسال">
                  <AlertCircle className="h-3.5 w-3.5" />
                </span>
              ) : message._pending ? (
                <Clock className="h-3 w-3" aria-label="جاري الإرسال" />
              ) : message.read_at ? (
                <CheckCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-label="مقروءة" />
              ) : (
                <Check className="h-3.5 w-3.5" aria-label="تم الإرسال" />
              )}
            </>
          )}
        </div>
      </div>

      {/* زر حذف خفيف عند التحويم على رسائل المستخدم نفسه */}
      {isMine && onDelete && !message._pending && !message._failed && (
        <button
          type="button"
          onClick={() => onDelete(message.id)}
          className="opacity-0 group-hover:opacity-100 focus:opacity-100 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 transition cursor-pointer"
          aria-label="حذف الرسالة"
          title="حذف الرسالة"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

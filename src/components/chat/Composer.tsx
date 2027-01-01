"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Mic,
  Paperclip,
  Image as ImageIcon,
  Film,
  FileText,
  X,
} from "lucide-react";
import type { LinkPreview } from "@/lib/types";
import { extractFirstUrl } from "@/lib/link-utils";
import { detectAttachmentCategory, validateFile } from "@/lib/upload";
import { formatFileSize } from "@/lib/format";
import { useDebounce } from "@/hooks/useDebounce";
import { VoiceRecorder } from "./VoiceRecorder";
import { LinkPreviewCard } from "./LinkPreviewCard";
import { Spinner } from "@/components/ui/Spinner";

interface StagedAttachment {
  file: File;
  category: "image" | "video" | "voice" | "file";
  previewUrl?: string;
}

interface ComposerProps {
  disabled?: boolean;
  sending?: boolean;
  onSendText: (text: string, linkPreview: LinkPreview | null) => Promise<void>;
  onSendAttachment: (
    file: File,
    category: "image" | "video" | "voice" | "file",
    caption: string
  ) => Promise<void>;
  onSendVoice: (blob: Blob, durationSeconds: number, mimeType: string) => Promise<void>;
  onError: (message: string) => void;
  externalDroppedFile?: File | null;
  onConsumeDroppedFile?: () => void;
}

export function Composer({
  disabled = false,
  sending = false,
  onSendText,
  onSendAttachment,
  onSendVoice,
  onError,
  externalDroppedFile,
  onConsumeDroppedFile,
}: ComposerProps) {
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [staged, setStaged] = useState<StagedAttachment | null>(null);
  const [linkPreview, setLinkPreview] = useState<LinkPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [dismissedUrl, setDismissedUrl] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const detectedUrl = extractFirstUrl(text);
  const debouncedUrl = useDebounce(detectedUrl, 550);

  // إغلاق قائمة المرفقات عند النقر خارجها
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // استلام ملف مسحوب إلى نافذة المحادثة
  useEffect(() => {
    if (!externalDroppedFile) return;
    stageFile(externalDroppedFile);
    onConsumeDroppedFile?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalDroppedFile]);

  // تنظيف روابط المعاينة المحلية عند تغيير الملف أو إغلاق المكوّن
  useEffect(() => {
    return () => {
      if (staged?.previewUrl) URL.revokeObjectURL(staged.previewUrl);
    };
  }, [staged]);

  // جلب معاينة الرابط تلقائياً عند كتابة أو لصق URL
  useEffect(() => {
    if (!debouncedUrl || debouncedUrl === dismissedUrl || staged) {
      if (!debouncedUrl) {
        setLinkPreview(null);
        setDismissedUrl(null);
      }
      return;
    }

    if (linkPreview?.url === debouncedUrl) return;

    let cancelled = false;
    setLoadingPreview(true);

    fetch("/api/link-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: debouncedUrl }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { preview?: LinkPreview };
        return data.preview ?? null;
      })
      .then((preview) => {
        if (!cancelled) {
          setLinkPreview(preview);
          setLoadingPreview(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedUrl, dismissedUrl, staged, linkPreview?.url]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const stageFile = (file: File, forcedCategory?: "image" | "video" | "file") => {
    const category = forcedCategory ?? detectAttachmentCategory(file);
    const check = validateFile(file, category, file.name);
    if (!check.valid) {
      onError(check.error);
      return;
    }

    if (staged?.previewUrl) URL.revokeObjectURL(staged.previewUrl);
    const previewUrl =
      category === "image" || category === "video" ? URL.createObjectURL(file) : undefined;

    setStaged({ file, category, previewUrl });
    setAttachMenuOpen(false);
    textareaRef.current?.focus();
  };

  const clearStaged = () => {
    if (staged?.previewUrl) URL.revokeObjectURL(staged.previewUrl);
    setStaged(null);
  };

  const handleSubmit = async () => {
    if (disabled || sending) return;

    if (staged) {
      const currentStaged = staged;
      const caption = text.trim();
      setStaged(null);
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      await onSendAttachment(currentStaged.file, currentStaged.category, caption);
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;

    const previewToSend = linkPreview;
    setText("");
    setLinkPreview(null);
    setDismissedUrl(null);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await onSendText(trimmed, previewToSend);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          stageFile(file, "image");
          break;
        }
      }
    }
  };

  const hasContent = Boolean(text.trim() || staged);

  return (
    <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 sm:px-4 py-2.5 space-y-2">
      {/* معاينة مرفق مُختار قبل الإرسال */}
      {staged && (
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2 animate-message-in">
          {staged.category === "image" && staged.previewUrl ? (
            <img
              src={staged.previewUrl}
              alt={staged.file.name}
              className="h-14 w-14 rounded-xl object-cover shrink-0"
            />
          ) : staged.category === "video" && staged.previewUrl ? (
            <video
              src={staged.previewUrl}
              className="h-14 w-14 rounded-xl object-cover shrink-0 bg-black"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <FileText className="h-5 w-5" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
              {staged.file.name}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {formatFileSize(staged.file.size)} • يمكنك كتابة تعليق مرافق
            </p>
          </div>

          <button
            type="button"
            onClick={clearStaged}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition cursor-pointer"
            aria-label="إلغاء المرفق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* معاينة رابط مباشر قبل الإرسال */}
      {!staged && (loadingPreview || linkPreview) && (
        <div className="animate-message-in">
          {loadingPreview && !linkPreview ? (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs text-[var(--text-muted)]">
              <Spinner className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>جاري جلب معاينة الرابط...</span>
            </div>
          ) : linkPreview ? (
            <LinkPreviewCard
              preview={linkPreview}
              compact
              onDismiss={() => {
                setDismissedUrl(linkPreview.url);
                setLinkPreview(null);
              }}
            />
          ) : null}
        </div>
      )}

      {/* وضع تسجيل الرسالة الصوتية */}
      {recording ? (
        <VoiceRecorder
          onCancel={() => setRecording(false)}
          onError={onError}
          onSend={async (blob, duration, mime) => {
            setRecording(false);
            await onSendVoice(blob, duration, mime);
          }}
        />
      ) : (
        <div className="flex items-end gap-2">
          {/* مدخلات الملفات المخفية */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) stageFile(f, "image");
              e.target.value = "";
            }}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) stageFile(f, "video");
              e.target.value = "";
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,.zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) stageFile(f, "file");
              e.target.value = "";
            }}
          />

          {/* قائمة المرفقات */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setAttachMenuOpen((prev) => !prev)}
              disabled={disabled || sending}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition cursor-pointer disabled:opacity-50 ${
                attachMenuOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--accent)]"
              }`}
              aria-label="إرفاق صورة أو فيديو أو ملف"
              title="إرفاق ملف أو وسائط"
            >
              <Paperclip className="h-5 w-5" />
            </button>

            {attachMenuOpen && (
              <div className="absolute bottom-13 start-0 z-30 w-48 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 shadow-xl animate-message-in">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-500/15 text-green-600">
                    <ImageIcon className="h-4 w-4" />
                  </span>
                  <span>صورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600">
                    <Film className="h-4 w-4" />
                  </span>
                  <span>فيديو</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span>ملف أو مستند</span>
                </button>
              </div>
            )}
          </div>

          {/* مربع كتابة الرسالة */}
          <div className="flex-1 min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] focus-within:border-[var(--accent)] focus-within:bg-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-lime-500/15 transition">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                adjustTextareaHeight();
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              disabled={disabled}
              placeholder={staged ? "أضف تعليقاً (اختياري)..." : "اكتب رسالتك هنا..."}
              className="w-full resize-none bg-transparent px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none max-h-[140px] leading-relaxed"
            />
          </div>

          {/* زر الإرسال أو تسجيل رسالة صوتية */}
          {hasContent ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={disabled || sending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition cursor-pointer disabled:opacity-60 shadow-sm shadow-lime-900/15"
              aria-label="إرسال الرسالة"
              title="إرسال"
            >
              {sending ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <Send className="h-4.5 w-4.5 -scale-x-100" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRecording(true)}
              disabled={disabled || sending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition cursor-pointer disabled:opacity-60 shadow-sm shadow-lime-900/15"
              aria-label="تسجيل رسالة صوتية"
              title="تسجيل رسالة صوتية"
            >
              <Mic className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

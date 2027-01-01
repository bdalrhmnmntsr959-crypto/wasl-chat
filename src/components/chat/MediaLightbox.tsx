"use client";

import React, { useEffect } from "react";
import { X, Download } from "lucide-react";

interface MediaLightboxProps {
  type: "image" | "video";
  url: string;
  title?: string;
  onClose: () => void;
}

export function MediaLightbox({ type, url, title, onClose }: MediaLightboxProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm animate-message-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <header
        className="flex items-center justify-between px-4 py-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-medium truncate max-w-[70%]">{title ?? "معاينة الوسائط"}</p>
        <div className="flex items-center gap-2">
          <a
            href={url}
            download={title ?? true}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition"
            aria-label="تنزيل"
            title="تنزيل"
          >
            <Download className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
            aria-label="إغلاق المعاينة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      <div
        className="flex-1 flex items-center justify-center p-4 min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {type === "image" ? (
          <img
            src={url}
            alt={title ?? "صورة"}
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
          />
        ) : (
          <video
            src={url}
            controls
            autoPlay
            className="max-h-full max-w-full rounded-xl shadow-2xl"
          />
        )}
      </div>
    </div>
  );
}

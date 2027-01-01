"use client";

import React, { useState } from "react";
import { ExternalLink, Globe, X } from "lucide-react";
import type { LinkPreview } from "@/lib/types";
import { getHostnameLabel, isSafeHttpUrl } from "@/lib/link-utils";

interface LinkPreviewCardProps {
  preview: LinkPreview;
  compact?: boolean;
  onDismiss?: () => void;
}

export function LinkPreviewCard({ preview, compact = false, onDismiss }: LinkPreviewCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeUrl = isSafeHttpUrl(preview.url) ? preview.url : "#";
  const host = preview.siteName || getHostnameLabel(preview.url);

  const cardContent = (
    <div
      className={`group flex overflow-hidden rounded-xl border border-black/10 dark:border-white/10 bg-[var(--bg-surface)]/90 transition ${
        compact ? "flex-row items-center gap-3 p-2" : "flex-col"
      }`}
    >
      {preview.image && !imgFailed && (
        <div
          className={
            compact
              ? "h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-surface-muted)]"
              : "w-full max-h-44 overflow-hidden bg-[var(--bg-surface-muted)] border-b border-black/5 dark:border-white/10"
          }
        >
          <img
            src={preview.image}
            alt={preview.title}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        </div>
      )}

      <div className="min-w-0 flex-1 p-2.5 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)]">
          {preview.favicon ? (
            <img
              src={preview.favicon}
              alt=""
              className="h-3.5 w-3.5 rounded-sm object-contain"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <Globe className="h-3 w-3 shrink-0" />
          )}
          <span className="truncate" dir="ltr">
            {host}
          </span>
          {!compact && <ExternalLink className="h-3 w-3 ms-auto shrink-0 opacity-60 group-hover:opacity-100" />}
        </div>

        <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
          {preview.title}
        </p>

        {preview.description && !compact && (
          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
            {preview.description}
          </p>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDismiss();
          }}
          className="me-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/10 hover:text-[var(--text-primary)] transition cursor-pointer"
          aria-label="إزالة معاينة الرابط"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  if (compact && onDismiss) {
    return cardContent;
  }

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block focus:outline-none focus:ring-2 focus:ring-lime-500/40 rounded-xl"
    >
      {cardContent}
    </a>
  );
}

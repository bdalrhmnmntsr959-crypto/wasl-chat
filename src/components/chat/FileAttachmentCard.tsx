"use client";

import React from "react";
import {
  FileText,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  File,
  Download,
} from "lucide-react";
import { formatFileSize } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";

interface FileAttachmentCardProps {
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  url: string | null;
  loading?: boolean;
}

function getFileIcon(name: string, mime: string | null) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf") || mime === "application/pdf") return FileText;
  if (lower.endsWith(".xls") || lower.endsWith(".xlsx") || lower.endsWith(".csv")) {
    return FileSpreadsheet;
  }
  if (lower.endsWith(".zip") || lower.endsWith(".rar") || lower.endsWith(".7z")) {
    return FileArchive;
  }
  if (lower.endsWith(".json") || lower.endsWith(".txt") || lower.endsWith(".md")) {
    return FileCode;
  }
  return File;
}

export function FileAttachmentCard({
  fileName,
  fileSize,
  mimeType,
  url,
  loading = false,
}: FileAttachmentCardProps) {
  const Icon = getFileIcon(fileName, mimeType);
  const ext = fileName.split(".").pop()?.toUpperCase().slice(0, 5) ?? "FILE";

  return (
    <div className="flex items-center gap-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] px-3 py-2.5 min-w-[220px] max-w-[310px]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
        <Icon className="h-5 w-5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="truncate text-sm font-medium text-[var(--text-primary)]" title={fileName}>
          {fileName}
        </p>
        <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
          <span dir="ltr">{ext}</span>
          {fileSize ? (
            <>
              <span>•</span>
              <span>{formatFileSize(fileSize)}</span>
            </>
          ) : null}
        </p>
      </div>

      {loading ? (
        <Spinner className="h-4 w-4 text-[var(--accent)] shrink-0" />
      ) : url ? (
        <a
          href={url}
          download={fileName}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--accent)] border border-black/5 dark:border-white/10 hover:bg-[var(--accent-soft)] transition"
          aria-label={`تنزيل ${fileName}`}
          title="تنزيل الملف"
        >
          <Download className="h-4 w-4" />
        </a>
      ) : null}
    </div>
  );
}

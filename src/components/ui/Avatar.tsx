"use client";

import React, { useState } from "react";
import { getAvatarColor, getInitials } from "@/lib/format";

interface AvatarProps {
  src?: string | null;
  name: string;
  seed?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  isOnline?: boolean;
  showPresence?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-20 w-20 text-2xl",
};

const DOT_MAP = {
  xs: "h-2 w-2",
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3 w-3",
  xl: "h-4 w-4",
};

export function Avatar({
  src,
  name,
  seed,
  size = "md",
  isOnline = false,
  showPresence = false,
  className = "",
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const bg = getAvatarColor(seed ?? name);
  const showImage = Boolean(src && !failed);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {showImage ? (
        <img
          src={src!}
          alt={name}
          onError={() => setFailed(true)}
          className={`${SIZE_MAP[size]} rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10`}
        />
      ) : (
        <div
          className={`${SIZE_MAP[size]} ${bg} rounded-full flex items-center justify-center font-semibold text-white select-none ring-1 ring-black/5`}
          aria-label={name}
        >
          {getInitials(name)}
        </div>
      )}

      {showPresence && (
        <span
          className={`absolute bottom-0 start-0 ${DOT_MAP[size]} rounded-full ring-2 ring-[var(--bg-surface)] ${
            isOnline ? "bg-green-500" : "bg-slate-400 dark:bg-slate-500"
          }`}
          title={isOnline ? "متصل الآن" : "غير متصل"}
        />
      )}
    </div>
  );
}

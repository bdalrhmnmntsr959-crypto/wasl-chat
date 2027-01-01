import React from "react";

interface WaslLogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  subtitle?: string;
}

export function WaslLogo({ size = "md", showText = true, subtitle }: WaslLogoProps) {
  const iconSize = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const textSize = size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        className={`${iconSize} shrink-0 rounded-2xl bg-[var(--accent)] flex items-center justify-center shadow-[0_3px_0_#3c8b05]`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="h-[68%] w-[68%]">
          <path
            d="M7 12C7 9.23858 9.23858 7 12 7H24C26.7614 7 29 9.23858 29 12V21C29 23.7614 26.7614 26 24 26H16L9.5 31V26H12C9.23858 26 7 23.7614 7 21V12Z"
            fill="#F7FFE8"
          />
          <circle cx="13.5" cy="16.5" r="2" fill="#46A302" />
          <circle cx="18" cy="16.5" r="2" fill="#46A302" />
          <circle cx="22.5" cy="16.5" r="2" fill="#46A302" />
        </svg>
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className={`${textSize} font-bold tracking-tight text-[var(--text-primary)]`}>
            وصل
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
}

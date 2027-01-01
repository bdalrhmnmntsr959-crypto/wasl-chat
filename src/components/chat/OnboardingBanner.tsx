"use client";

import React, { useState } from "react";
import { Sparkles, Check, X } from "lucide-react";
import type { CurrentUser } from "@/lib/types";
import { Spinner } from "@/components/ui/Spinner";

interface OnboardingBannerProps {
  user: CurrentUser;
  onUpdated: (user: CurrentUser) => void;
  onDismiss: () => void;
  onError: (msg: string) => void;
}

export function OnboardingBanner({
  user,
  onUpdated,
  onDismiss,
  onError,
}: OnboardingBannerProps) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [username, setUsername] = useState(user.username);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          username: username.trim().toLowerCase().replace(/^@/, ""),
          needs_onboarding: false,
        }),
      });
      const data = (await res.json()) as { user?: CurrentUser; error?: string };
      if (!res.ok || !data.user) {
        onError(data.error ?? "تعذّر حفظ الاسم الظاهر.");
        setSaving(false);
        return;
      }
      onUpdated(data.user);
    } catch {
      onError("تعذّر الاتصال بالخادم.");
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="shrink-0 flex flex-wrap items-center gap-2 border-b border-lime-500/20 bg-[var(--accent-soft)]/70 px-4 py-2.5 text-xs"
    >
      <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
        <Sparkles className="h-4 w-4 shrink-0" />
        <span>اضبط اسمك الظاهر ومعرّف البحث ليجدك أصدقاؤك بسهولة:</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="الاسم الظاهر"
          className="flex-1 min-w-[120px] max-w-[180px] rounded-lg border border-lime-600/20 bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          required
        />
        <div className="relative flex-1 min-w-[120px] max-w-[170px]">
          <span className="pointer-events-none absolute inset-y-0 start-2 flex items-center text-[var(--text-muted)]">
            @
          </span>
          <input
            type="text"
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            placeholder="username"
            className="w-full rounded-lg border border-lime-600/20 bg-[var(--bg-surface)] ps-6 pe-2.5 py-1.5 text-xs text-[var(--text-primary)] text-start focus:border-[var(--accent)] focus:outline-none"
            required
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer disabled:opacity-60"
        >
          {saving ? <Spinner className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
          <span>حفظ</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-black/5 cursor-pointer"
          aria-label="إخفاء التذكير"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}

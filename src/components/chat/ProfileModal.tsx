"use client";

import React, { useRef, useState } from "react";
import { X, Camera, LogOut, Save, AlertCircle } from "lucide-react";
import type { CurrentUser } from "@/lib/types";
import { uploadAvatar } from "@/lib/upload";
import { Avatar } from "@/components/ui/Avatar";
import { Spinner } from "@/components/ui/Spinner";

interface ProfileModalProps {
  user: CurrentUser;
  onClose: () => void;
  onUpdated: (updated: CurrentUser) => void;
  onSignOut: () => Promise<void>;
  onSuccess: (message: string) => void;
}

export function ProfileModal({
  user,
  onClose,
  onUpdated,
  onSignOut,
  onSuccess,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar_url);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = async (file: File) => {
    setError(null);
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadAvatar(user.id, file);
      setAvatarUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر رفع الصورة الرمزية.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          username: username.trim().toLowerCase().replace(/^@/, ""),
          bio: bio.trim(),
          avatar_url: avatarUrl,
          needs_onboarding: false,
        }),
      });
      const data = (await res.json()) as { user?: CurrentUser; error?: string };

      if (!res.ok || !data.user) {
        setError(data.error ?? "تعذّر حفظ التعديلات.");
        setSaving(false);
        return;
      }

      onUpdated(data.user);
      onSuccess("تم تحديث ملفك الشخصي بنجاح.");
      onClose();
    } catch {
      setError("حدث خطأ أثناء حفظ البيانات.");
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await onSignOut();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-message-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">الملف الشخصي والإعدادات</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* الصورة الرمزية */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative">
              <Avatar src={avatarUrl} name={displayName || user.display_name} seed={user.id} size="xl" />
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleAvatarChange(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute bottom-0 end-0 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-md ring-2 ring-[var(--bg-surface)] hover:bg-[var(--accent-hover)] transition cursor-pointer"
                aria-label="تغيير الصورة الرمزية"
                title="تغيير الصورة"
              >
                {uploadingAvatar ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)]" dir="ltr">
              {user.email}
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              الاسم الظاهر
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              اسم المستخدم (للبحث)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-sm text-[var(--text-muted)]">
                @
              </span>
              <input
                type="text"
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-7 pe-3.5 py-2.5 text-sm text-[var(--text-primary)] text-start focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              نبذة قصيرة (اختياري)
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={240}
              placeholder="اكتب نبذة مختصرة عنك..."
              className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-500/10 transition cursor-pointer disabled:opacity-60"
            >
              {signingOut ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span>تسجيل الخروج</span>
            </button>

            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer disabled:opacity-60"
            >
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              <span>حفظ التغييرات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, AlertCircle, ArrowLeft } from "lucide-react";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { Spinner } from "@/components/ui/Spinner";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("error") === "oauth_failed";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthError ? "تعذّر إكمال تسجيل الدخول عبر Google. حاول مرة أخرى." : null
  );

  const envReady = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError("يرجى إدخال البريد الإلكتروني أو اسم المستخدم وكلمة المرور.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      const payload = (await response.json()) as { ok?: boolean; error?: string };

      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "تعذّر تسجيل الدخول.");
        setLoading(false);
        return;
      }

      const rawNext = searchParams.get("next") ?? "/chat";
      const target = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/chat";
      router.replace(target);
      router.refresh();
    } catch {
      setError("حدث خطأ في الاتصال بالخادم. حاول مرة أخرى.");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">مرحباً بعودتك</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          سجّل دخولك لمتابعة محادثاتك الفورية على وصل.
        </p>
      </div>

      {!envReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
          لم يتم ربط Supabase بعد. انسخ الملف <code>.env.example</code> إلى <code>.env.local</code>{" "}
          وأدخل رابط ومفتاح مشروعك لتفعيل تسجيل الدخول.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <GoogleAuthButton label="تسجيل الدخول باستخدام Google" onError={setError} />

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-[var(--border-subtle)]" />
        <span className="px-3 text-xs font-medium text-[var(--text-muted)]">أو</span>
        <div className="flex-1 border-t border-[var(--border-subtle)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="login-identifier"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            البريد الإلكتروني أو اسم المستخدم
          </label>
          <input
            id="login-identifier"
            type="text"
            autoComplete="username"
            dir="ltr"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="name@example.com أو @username"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-start focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-lime-500/20 transition"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            كلمة المرور
          </label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 pe-11 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-start focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-lime-500/20 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 end-0 flex items-center px-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
              aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] transition disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <>
              <span>دخول إلى المحادثات</span>
              <ArrowLeft className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--text-secondary)]">
        ليس لديك حساب بعد؟{" "}
        <Link
          href="/register"
          className="font-semibold text-[var(--accent)] hover:underline underline-offset-4"
        >
          أنشئ حساباً جديداً
        </Link>
      </p>
    </div>
  );
}

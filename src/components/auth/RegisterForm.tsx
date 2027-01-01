"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validators";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { Spinner } from "@/components/ui/Spinner";

export function RegisterForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmailConfirm, setPendingEmailConfirm] = useState(false);

  const envReady = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!envReady) {
      setError("إعدادات Supabase غير مكتملة. انسخ .env.example إلى .env.local وأدخل مفاتيح مشروعك.");
      return;
    }

    const parsed = registerSchema.safeParse({
      displayName,
      username: username.replace(/^@/, ""),
      email,
      password,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "يرجى مراجعة البيانات المدخلة.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/chat`,
          data: {
            display_name: parsed.data.displayName,
            username: parsed.data.username,
          },
        },
      });

      if (signUpError) {
        if (signUpError.message.toLowerCase().includes("already registered")) {
          setError("هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.");
        } else if (signUpError.message.toLowerCase().includes("username")) {
          setError("اسم المستخدم غير متاح، اختر اسماً آخر.");
        } else {
          setError(signUpError.message || "تعذّر إنشاء الحساب. حاول مرة أخرى.");
        }
        setLoading(false);
        return;
      }

      if (data.session) {
        router.replace("/chat");
        router.refresh();
      } else {
        setPendingEmailConfirm(true);
        setLoading(false);
      }
    } catch {
      setError("حدث خطأ غير متوقع أثناء إنشاء الحساب.");
      setLoading(false);
    }
  };

  if (pendingEmailConfirm) {
    return (
      <div className="space-y-4 text-center py-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-[var(--text-primary)]">تحقق من بريدك الإلكتروني</h2>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          أرسلنا رابط تفعيل إلى <span className="font-semibold" dir="ltr">{email}</span>.
          افتح الرابط ليُوجَّه حسابك تلقائياً إلى المحادثات.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] transition"
        >
          العودة لتسجيل الدخول
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">إنشاء حساب جديد</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          ابدأ التواصل الفوري خلال ثوانٍ عبر Google أو بالبريد الإلكتروني.
        </p>
      </div>

      {!envReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
          لم يتم ربط Supabase بعد. انسخ الملف <code>.env.example</code> إلى <code>.env.local</code>{" "}
          وأدخل رابط ومفتاح مشروعك لتفعيل إنشاء الحسابات.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <GoogleAuthButton label="إنشاء حساب سريع عبر Google" onError={setError} />

      <div className="relative flex items-center py-1">
        <div className="flex-1 border-t border-[var(--border-subtle)]" />
        <span className="px-3 text-xs font-medium text-[var(--text-muted)]">أو بالبريد الإلكتروني</span>
        <div className="flex-1 border-t border-[var(--border-subtle)]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="reg-display-name"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              الاسم الظاهر
            </label>
            <input
              id="reg-display-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="مثال: سارة العلي"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-lime-500/20 transition"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reg-username"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              اسم المستخدم (للبحث)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-sm text-[var(--text-muted)]">
                @
              </span>
              <input
                id="reg-username"
                type="text"
                dir="ltr"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="sara_ali"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-7 pe-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-start focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-lime-500/20 transition"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="reg-email"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            البريد الإلكتروني
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-start focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-lime-500/20 transition"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="reg-password"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            كلمة المرور
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8 أحرف على الأقل"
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
              <span>إنشاء الحساب وبدء الدردشة</span>
              <ArrowLeft className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--text-secondary)]">
        لديك حساب بالفعل؟{" "}
        <Link
          href="/login"
          className="font-semibold text-[var(--accent)] hover:underline underline-offset-4"
        >
          سجّل دخولك
        </Link>
      </p>
    </div>
  );
}

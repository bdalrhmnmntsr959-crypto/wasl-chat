import React from "react";
import { WaslLogo } from "@/components/brand/WaslLogo";
import { MessageSquareText, Mic, Paperclip, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    icon: MessageSquareText,
    title: "مراسلة لحظية فائقة السرعة",
    desc: "استقبل الرسائل ومؤشرات القراءة والحضور في الوقت الحقيقي.",
  },
  {
    icon: Mic,
    title: "رسائل صوتية بمشغّل مدمج",
    desc: "سجّل وأرسل ملاحظاتك الصوتية واستمع إليها مباشرة داخل المحادثة.",
  },
  {
    icon: Paperclip,
    title: "وسائط وملفات ومعاينة روابط",
    desc: "شارك الصور والفيديوهات والمستندات والروابط ببطاقات معاينة واضحة.",
  },
  {
    icon: ShieldCheck,
    title: "خصوصية وحماية كاملة للبيانات",
    desc: "سياسات أمان RLS وروابط موقّعة خاصة لكل ملف ومرفق.",
  },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex bg-[var(--bg-app)]">
      {/* Duolingo-inspired lime showcase panel */}
      <aside className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-gradient-to-br from-[#398b0b] via-[#58cc02] to-[#86dc3c] p-12 text-[#18340e] relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-28 -start-28 h-80 w-80 rounded-full bg-lime-100/30 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -end-28 h-96 w-96 rounded-full bg-yellow-100/35 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3 rounded-2xl bg-white/85 backdrop-blur-sm px-4 py-2.5 border border-white/70 shadow-[0_4px_0_rgba(34,92,4,0.18)]">
            <div className="h-9 w-9 rounded-xl bg-[#58cc02] flex items-center justify-center shadow-[0_2px_0_#3c8b05]">
              <svg viewBox="0 0 36 36" fill="none" className="h-6 w-6">
                <path
                  d="M7 12C7 9.23858 9.23858 7 12 7H24C26.7614 7 29 9.23858 29 12V21C29 23.7614 26.7614 26 24 26H16L9.5 31V26H12C9.23858 26 7 23.7614 7 21V12Z"
                  fill="#F7FFE8"
                />
                <circle cx="13.5" cy="16.5" r="2" fill="#46A302" />
                <circle cx="18" cy="16.5" r="2" fill="#46A302" />
                <circle cx="22.5" cy="16.5" r="2" fill="#46A302" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-lg leading-none">وصل</p>
              <p className="text-[11px] text-[#486738] mt-1">مساحة تواصل عربية عصرية</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-6 my-auto py-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-xs font-bold text-[#39780f] shadow-sm">
            <span aria-hidden="true">✦</span>
            <span>تواصل بخطوات خضراء</span>
          </div>
          <h2 className="text-3xl font-bold leading-snug">
            كل محادثة تقرّبكم،
            <br />
            وكل رسالة تصنع فرقاً.
          </h2>
          <p className="text-[#244618] text-sm leading-relaxed max-w-md">
            صُمّم «وصل» للمحادثات الفردية السريعة، تبادل الرسائل الصوتية، الوسائط، الملفات،
            والروابط بكل خصوصية وسهولة عبر المتصفح على الجوال وسطح المكتب.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 max-w-md">
            {FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl bg-white/90 border border-white/70 px-4 py-3 shadow-[0_3px_0_rgba(34,92,4,0.16)]"
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#e7f8d9] text-[#46a302]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#253b1b]">{item.title}</h3>
                    <p className="text-xs text-[#5c7053] mt-0.5">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs font-medium text-[#244618]">
          مدعوم بـ Next.js و TypeScript و Supabase
        </p>
      </aside>

      {/* Login and registration forms */}
      <main className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center lg:hidden">
            <WaslLogo size="lg" subtitle="محادثات فورية بالعربية" />
          </div>
          <div className="rounded-3xl border-2 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-[0_6px_0_rgba(48,76,31,0.08)]">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

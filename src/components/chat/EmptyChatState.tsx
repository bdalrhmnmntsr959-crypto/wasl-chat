"use client";

import React from "react";
import { UserPlus, Mic, Paperclip, Link2 } from "lucide-react";
import { WaslLogo } from "@/components/brand/WaslLogo";

export function EmptyChatState({ onOpenSearch }: { onOpenSearch: () => void }) {
  return (
    <div className="hidden md:flex flex-1 flex-col items-center justify-center chat-canvas-pattern p-8 text-center">
      <div className="max-w-md space-y-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 backdrop-blur-xs p-8 shadow-xs">
        <div className="flex justify-center">
          <WaslLogo size="lg" showText={false} />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">أهلاً بك في وصل</h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            اختر محادثة من القائمة الجانبية، أو ابحث عن صديق بالاسم أو اسم المستخدم لبدء
            محادثة فورية.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-medium text-[var(--text-secondary)]">
          <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--bg-surface-muted)] p-3">
            <Mic className="h-4 w-4 text-[var(--accent)]" />
            <span>رسائل صوتية</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--bg-surface-muted)] p-3">
            <Paperclip className="h-4 w-4 text-[var(--accent)]" />
            <span>وسائط وملفات</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-[var(--bg-surface-muted)] p-3">
            <Link2 className="h-4 w-4 text-[var(--accent)]" />
            <span>معاينة روابط</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>إضافة صديق وبدء محادثة</span>
        </button>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { ArrowRight, Search, X } from "lucide-react";
import type { ConversationSummary } from "@/lib/types";
import { formatLastSeen } from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";

interface ChatHeaderProps {
  conversation: ConversationSummary;
  isOnline: boolean;
  onBackMobile: () => void;
  searchOpen: boolean;
  searchQuery: string;
  onToggleSearch: () => void;
  onSearchChange: (value: string) => void;
}

export function ChatHeader({
  conversation,
  isOnline,
  onBackMobile,
  searchOpen,
  searchQuery,
  onToggleSearch,
  onSearchChange,
}: ChatHeaderProps) {
  return (
    <header className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 sm:px-5 py-2.5 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBackMobile}
          className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
          aria-label="العودة إلى قائمة المحادثات"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <Avatar
          src={conversation.peer_avatar_url}
          name={conversation.peer_display_name}
          seed={conversation.peer_id}
          size="md"
          showPresence
          isOnline={isOnline}
        />

        <div className="flex-1 min-w-0">
          <h2 className="truncate text-sm sm:text-base font-bold text-[var(--text-primary)] leading-tight">
            {conversation.peer_display_name}
          </h2>
          <div className="flex items-center gap-2 text-xs mt-0.5">
            <span
              className={`font-medium truncate ${
                isOnline ? "text-green-600 dark:text-green-400" : "text-[var(--text-muted)]"
              }`}
            >
              {formatLastSeen(conversation.peer_last_seen_at, isOnline)}
            </span>
            <span className="hidden sm:inline text-[var(--text-muted)]">•</span>
            <span className="hidden sm:inline text-[var(--text-muted)] truncate" dir="ltr">
              @{conversation.peer_username}
            </span>
          </div>
        </div>

        {/* زر البحث داخل المحادثة فقط — بدون أي أزرار مكالمات */}
        <button
          type="button"
          onClick={onToggleSearch}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition cursor-pointer ${
            searchOpen
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          }`}
          aria-label="البحث في الرسائل"
          title="البحث في الرسائل"
        >
          {searchOpen ? <X className="h-4.5 w-4.5" /> : <Search className="h-4.5 w-4.5" />}
        </button>
      </div>

      {searchOpen && (
        <div className="relative animate-message-in">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث داخل هذه المحادثة..."
            autoFocus
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-9 pe-9 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute inset-y-0 end-2.5 my-auto flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-black/5 cursor-pointer"
              aria-label="مسح البحث"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </header>
  );
}

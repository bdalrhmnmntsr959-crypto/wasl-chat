"use client";

import React, { useEffect, useState } from "react";
import { Search, UserPlus, MessageCircle, Check, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { SearchUserResult } from "@/lib/types";
import { useDebounce } from "@/hooks/useDebounce";
import { Avatar } from "@/components/ui/Avatar";
import { Spinner } from "@/components/ui/Spinner";

interface UserSearchPanelProps {
  onlineUsers: Set<string>;
  onAddAndChat: (user: SearchUserResult) => Promise<void>;
  onStartChat: (userId: string) => Promise<void>;
  onError: (msg: string) => void;
}

export function UserSearchPanel({
  onlineUsers,
  onAddAndChat,
  onStartChat,
  onError,
}: UserSearchPanelProps) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  const [results, setResults] = useState<SearchUserResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const supabase = createClient();

    supabase
      .rpc("search_users", { p_query: trimmed, p_limit: 25 })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          onError("تعذّر تنفيذ البحث. تحقق من الاتصال بقاعدة البيانات.");
          setResults([]);
        } else {
          setResults((data as SearchUserResult[]) ?? []);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, onError]);

  const handleAction = async (user: SearchUserResult, mode: "add" | "chat") => {
    setBusyUserId(user.id);
    try {
      if (mode === "add") {
        await onAddAndChat(user);
        setResults((prev) =>
          prev.map((item) =>
            item.id === user.id ? { ...item, friendship_status: "accepted" } : item
          )
        );
      } else {
        await onStartChat(user.id);
      }
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-[var(--border-subtle)]">
        <div className="relative">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو @username..."
            autoFocus
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-9 pe-9 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute inset-y-0 end-2.5 my-auto flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-black/5 cursor-pointer"
              aria-label="مسح البحث"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          أضف أي صديق بنقرة واحدة وابدأ محادثة مباشرة معه فوراً.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-[var(--text-muted)]">
            <Spinner className="h-5 w-5 text-[var(--accent)]" />
            <span className="text-xs">جاري البحث عن المستخدمين...</span>
          </div>
        ) : !debouncedQuery.trim() ? (
          <div className="py-12 px-4 text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <UserPlus className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">اعثر على أصدقائك</p>
            <p className="text-xs text-[var(--text-secondary)]">
              اكتب اسم الشخص أو اسم المستخدم مثل <code dir="ltr">@sara_ali</code>.
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-[var(--text-muted)]">
            لم يتم العثور على مستخدمين مطابقين لـ «{debouncedQuery.trim()}».
          </div>
        ) : (
          results.map((user) => {
            const isFriend = user.friendship_status === "accepted";
            const isBlocked = user.friendship_status === "blocked";
            const isBusy = busyUserId === user.id;

            return (
              <div
                key={user.id}
                className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-[var(--bg-surface-muted)] transition"
              >
                <Avatar
                  src={user.avatar_url}
                  name={user.display_name}
                  seed={user.id}
                  size="md"
                  showPresence
                  isOnline={onlineUsers.has(user.id)}
                />

                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {user.display_name}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]" dir="ltr">
                    @{user.username}
                  </p>
                </div>

                {isBlocked ? (
                  <span className="text-[11px] font-medium text-rose-500 px-2">محظور</span>
                ) : isFriend ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleAction(user, "chat")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:opacity-85 transition cursor-pointer disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>مراسلة</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleAction(user, "add")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <>
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>إضافة ومراسلة</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

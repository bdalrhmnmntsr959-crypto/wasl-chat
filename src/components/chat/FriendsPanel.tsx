"use client";

import React, { useState } from "react";
import { MessageCircle, UserMinus, Users, Search } from "lucide-react";
import type { FriendItem } from "@/lib/types";
import { formatLastSeen } from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";
import { Spinner } from "@/components/ui/Spinner";

interface FriendsPanelProps {
  friends: FriendItem[];
  onlineUsers: Set<string>;
  onStartChat: (peerId: string) => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onOpenSearch: () => void;
}

export function FriendsPanel({
  friends,
  onlineUsers,
  onStartChat,
  onRemoveFriend,
  onOpenSearch,
}: FriendsPanelProps) {
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = friends.filter((f) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      f.peer_display_name.toLowerCase().includes(q) ||
      f.peer_username.toLowerCase().includes(q)
    );
  });

  const handleStart = async (peerId: string) => {
    setBusyId(peerId);
    try {
      await onStartChat(peerId);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (friendshipId: string) => {
    setBusyId(friendshipId);
    try {
      await onRemoveFriend(friendshipId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {friends.length > 0 && (
        <div className="p-3 border-b border-[var(--border-subtle)]">
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="تصفية الأصدقاء..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-9 pe-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
        {friends.length === 0 ? (
          <div className="py-14 px-5 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Users className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                قائمة أصدقائك فارغة حالياً
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                ابحث عن أصدقائك بالاسم أو اسم المستخدم لإضافتهم فوراً.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>البحث عن مستخدمين</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--text-muted)]">
            لا توجد نتائج مطابقة.
          </p>
        ) : (
          filtered.map((friend) => {
            const isOnline = onlineUsers.has(friend.peer_id);
            const busyChat = busyId === friend.peer_id;
            const busyRemove = busyId === friend.friendship_id;

            return (
              <div
                key={friend.friendship_id}
                className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-[var(--bg-surface-muted)] transition"
              >
                <Avatar
                  src={friend.peer_avatar_url}
                  name={friend.peer_display_name}
                  seed={friend.peer_id}
                  size="md"
                  showPresence
                  isOnline={isOnline}
                />

                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {friend.peer_display_name}
                  </p>
                  <p
                    className={`truncate text-xs ${
                      isOnline ? "text-green-600 dark:text-green-400" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {formatLastSeen(friend.peer_last_seen_at, isOnline)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={busyChat}
                    onClick={() => handleStart(friend.peer_id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-85 transition cursor-pointer"
                    aria-label="بدء محادثة"
                    title="بدء محادثة"
                  >
                    {busyChat ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <MessageCircle className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busyRemove}
                    onClick={() => handleRemove(friend.friendship_id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 transition cursor-pointer"
                    aria-label="إزالة الصديق"
                    title="إزالة جهة الاتصال"
                  >
                    {busyRemove ? (
                      <Spinner className="h-3.5 w-3.5" />
                    ) : (
                      <UserMinus className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

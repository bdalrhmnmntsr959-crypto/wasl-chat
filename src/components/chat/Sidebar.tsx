"use client";

import React, { useState } from "react";
import {
  MessageSquare,
  Users,
  Search,
  Settings,
  Moon,
  Sun,
  UserPlus,
} from "lucide-react";
import type {
  ConversationSummary,
  CurrentUser,
  FriendItem,
  SearchUserResult,
} from "@/lib/types";
import { Avatar } from "@/components/ui/Avatar";
import { WaslLogo } from "@/components/brand/WaslLogo";
import { ConversationItem } from "./ConversationItem";
import { FriendsPanel } from "./FriendsPanel";
import { UserSearchPanel } from "./UserSearchPanel";

export type SidebarTab = "chats" | "friends" | "search";

interface SidebarProps {
  currentUser: CurrentUser;
  conversations: ConversationSummary[];
  friends: FriendItem[];
  activeConversationId: string | null;
  onlineUsers: Set<string>;
  tab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  onSelectConversation: (conversationId: string) => void;
  onAddAndChat: (user: SearchUserResult) => Promise<void>;
  onStartChat: (peerId: string) => Promise<void>;
  onRemoveFriend: (friendshipId: string) => Promise<void>;
  onOpenProfile: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onError: (msg: string) => void;
}

export function Sidebar({
  currentUser,
  conversations,
  friends,
  activeConversationId,
  onlineUsers,
  tab,
  onTabChange,
  onSelectConversation,
  onAddAndChat,
  onStartChat,
  onRemoveFriend,
  onOpenProfile,
  darkMode,
  onToggleDarkMode,
  onError,
}: SidebarProps) {
  const [chatFilter, setChatFilter] = useState("");

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);

  const filteredConversations = conversations.filter((c) => {
    const q = chatFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.peer_display_name.toLowerCase().includes(q) ||
      c.peer_username.toLowerCase().includes(q) ||
      c.last_message_preview?.toLowerCase().includes(q)
    );
  });

  return (
    <aside className="flex h-full w-full md:w-[340px] lg:w-[370px] shrink-0 flex-col border-e border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* رأس الشريط الجانبي */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
        <WaslLogo size="sm" />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
            aria-label={darkMode ? "التبديل للوضع الفاتح" : "التبديل للوضع الداكن"}
            title={darkMode ? "الوضع الفاتح" : "الوضع الداكن"}
          >
            {darkMode ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </button>

          <button
            type="button"
            onClick={() => onTabChange("search")}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
            aria-label="إضافة صديق"
            title="بحث وإضافة صديق"
          >
            <UserPlus className="h-4.5 w-4.5" />
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2 rounded-xl p-1 pe-1.5 hover:bg-[var(--bg-surface-muted)] transition cursor-pointer"
            aria-label="إعدادات الحساب"
            title="الملف الشخصي والإعدادات"
          >
            <Avatar
              src={currentUser.avatar_url}
              name={currentUser.display_name}
              seed={currentUser.id}
              size="sm"
              showPresence
              isOnline
            />
            <Settings className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          </button>
        </div>
      </div>

      {/* تبويبات التنقل */}
      <div className="shrink-0 grid grid-cols-3 gap-1 p-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50">
        <button
          type="button"
          onClick={() => onTabChange("chats")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
            tab === "chats"
              ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>المحادثات</span>
          {totalUnread > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white tabular-nums">
              {totalUnread > 99 ? "99+" : totalUnread}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange("friends")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
            tab === "friends"
              ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>الأصدقاء</span>
          {friends.length > 0 && (
            <span className="text-[10px] opacity-70 tabular-nums">({friends.length})</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange("search")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
            tab === "search"
              ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>البحث</span>
        </button>
      </div>

      {/* محتوى التبويب النشط */}
      <div className="flex-1 min-h-0 flex flex-col">
        {tab === "chats" && (
          <>
            <div className="p-3 border-b border-[var(--border-subtle)]">
              <div className="relative">
                <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={chatFilter}
                  onChange={(e) => setChatFilter(e.target.value)}
                  placeholder="ابحث في محادثاتك..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] ps-9 pe-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none transition"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
              {filteredConversations.length === 0 ? (
                <div className="py-14 px-5 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <MessageSquare className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {chatFilter.trim() ? "لا توجد محادثات مطابقة" : "لا توجد محادثات بعد"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {chatFilter.trim()
                        ? "جرّب البحث باسم آخر."
                        : "ابحث عن صديق وأضفه بنقرة واحدة لبدء أول محادثة."}
                    </p>
                  </div>
                  {!chatFilter.trim() && (
                    <button
                      type="button"
                      onClick={() => onTabChange("search")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] transition cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>إضافة صديق وبدء محادثة</span>
                    </button>
                  )}
                </div>
              ) : (
                filteredConversations.map((conv) => (
                  <ConversationItem
                    key={conv.conversation_id}
                    conversation={conv}
                    active={conv.conversation_id === activeConversationId}
                    isOnline={onlineUsers.has(conv.peer_id)}
                    currentUserId={currentUser.id}
                    onSelect={() => onSelectConversation(conv.conversation_id)}
                  />
                ))
              )}
            </div>
          </>
        )}

        {tab === "friends" && (
          <FriendsPanel
            friends={friends}
            onlineUsers={onlineUsers}
            onStartChat={onStartChat}
            onRemoveFriend={onRemoveFriend}
            onOpenSearch={() => onTabChange("search")}
          />
        )}

        {tab === "search" && (
          <UserSearchPanel
            onlineUsers={onlineUsers}
            onAddAndChat={onAddAndChat}
            onStartChat={onStartChat}
            onError={onError}
          />
        )}
      </div>
    </aside>
  );
}

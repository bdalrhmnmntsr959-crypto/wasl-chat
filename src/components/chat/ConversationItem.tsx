"use client";

import React from "react";
import { Mic, Image as ImageIcon, Film, FileText, Link2 } from "lucide-react";
import type { ConversationSummary } from "@/lib/types";
import { formatConversationTime } from "@/lib/format";
import { Avatar } from "@/components/ui/Avatar";

interface ConversationItemProps {
  conversation: ConversationSummary;
  active: boolean;
  isOnline: boolean;
  currentUserId: string;
  onSelect: () => void;
}

export function ConversationItem({
  conversation,
  active,
  isOnline,
  currentUserId,
  onSelect,
}: ConversationItemProps) {
  const isLastMine = conversation.last_message_sender_id === currentUserId;

  const renderPreviewIcon = () => {
    switch (conversation.last_message_type) {
      case "voice":
        return <Mic className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />;
      case "image":
        return <ImageIcon className="h-3.5 w-3.5 shrink-0 text-green-600" />;
      case "video":
        return <Film className="h-3.5 w-3.5 shrink-0 text-sky-600" />;
      case "file":
        return <FileText className="h-3.5 w-3.5 shrink-0 text-amber-600" />;
      case "link":
        return <Link2 className="h-3.5 w-3.5 shrink-0 text-lime-600" />;
      default:
        return null;
    }
  };

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition cursor-pointer ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
          : "hover:bg-[var(--bg-surface-muted)] text-[var(--text-primary)]"
      }`}
    >
      <Avatar
        src={conversation.peer_avatar_url}
        name={conversation.peer_display_name}
        seed={conversation.peer_id}
        size="md"
        showPresence
        isOnline={isOnline}
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
            {conversation.peer_display_name}
          </p>
          <span
            className={`shrink-0 text-[11px] tabular-nums ${
              conversation.unread_count > 0
                ? "font-semibold text-[var(--accent)]"
                : "text-[var(--text-muted)]"
            }`}
          >
            {formatConversationTime(conversation.last_message_at ?? conversation.created_at)}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 min-w-0 flex-1 text-xs text-[var(--text-secondary)]">
            {isLastMine && conversation.last_message_preview && (
              <span className="shrink-0 text-[var(--text-muted)]">أنت:</span>
            )}
            {renderPreviewIcon()}
            <span className="truncate">
              {conversation.last_message_preview ?? "محادثة جديدة — أرسل أول رسالة"}
            </span>
          </p>

          {conversation.unread_count > 0 && (
            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[11px] font-bold text-white tabular-nums">
              {conversation.unread_count > 99 ? "99+" : conversation.unread_count}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

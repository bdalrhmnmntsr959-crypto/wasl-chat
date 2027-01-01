"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import type { MessageItem } from "@/lib/types";
import { formatDateDivider, isSameDay } from "@/lib/format";
import { MessageBubble } from "./MessageBubble";
import { Spinner } from "@/components/ui/Spinner";

interface MessageListProps {
  messages: MessageItem[];
  currentUserId: string;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  onOpenMedia: (media: { type: "image" | "video"; url: string; title?: string }) => void;
  onDeleteMessage: (messageId: string) => void;
  peerName: string;
  searchQuery?: string;
}

export function MessageList({
  messages,
  currentUserId,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  onOpenMedia,
  onDeleteMessage,
  peerName,
  searchQuery = "",
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const prevCountRef = useRef(0);
  const prevFirstIdRef = useRef<string | null>(null);

  const filteredMessages = searchQuery.trim()
    ? messages.filter((m) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          m.content?.toLowerCase().includes(q) ||
          m.file_name?.toLowerCase().includes(q) ||
          m.link_preview?.title?.toLowerCase().includes(q)
        );
      })
    : messages;

  const isNearBottom = () => {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  };

  useEffect(() => {
    const firstId = messages[0]?.id ?? null;
    const isPrepending =
      messages.length > prevCountRef.current &&
      prevFirstIdRef.current !== null &&
      firstId !== prevFirstIdRef.current;

    if (!isPrepending && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      const sentByMe = lastMsg?.sender_id === currentUserId;
      if (prevCountRef.current === 0) {
        scrollToBottom("auto");
      } else if (sentByMe || isNearBottom()) {
        scrollToBottom("smooth");
      }
    }

    prevCountRef.current = messages.length;
    prevFirstIdRef.current = firstId;
  }, [messages, currentUserId]);

  const handleScroll = () => {
    setShowScrollButton(!isNearBottom());
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-[var(--text-muted)] chat-canvas-pattern">
        <Spinner className="h-6 w-6 text-[var(--accent)]" />
        <p className="text-sm">جاري تحميل المحادثة...</p>
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-h-0 flex flex-col chat-canvas-pattern">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto custom-scrollbar px-3 sm:px-6 py-4 space-y-1.5"
      >
        {hasMore && !searchQuery.trim() && (
          <div className="flex justify-center pb-3">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-lime-500/40 transition shadow-sm cursor-pointer disabled:opacity-60"
            >
              {loadingMore && <Spinner className="h-3.5 w-3.5" />}
              <span>تحميل رسائل أقدم</span>
            </button>
          </div>
        )}

        {filteredMessages.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 px-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <MessageCircle className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {searchQuery.trim()
                  ? "لا توجد رسائل مطابقة لبحثك"
                  : `ابدأ محادثتك مع ${peerName}`}
              </p>
              <p className="text-xs text-[var(--text-secondary)] max-w-xs">
                {searchQuery.trim()
                  ? "جرّب كلمة مفتاحية أخرى."
                  : "أرسل رسالة نصية، ملاحظة صوتية، صورة، فيديو، ملفاً، أو رابطاً."}
              </p>
            </div>
          </div>
        ) : (
          filteredMessages.map((msg, idx) => {
            const prev = filteredMessages[idx - 1];
            const next = filteredMessages[idx + 1];
            const msgDate = new Date(msg.created_at);
            const showDateDivider =
              !prev || !isSameDay(msgDate, new Date(prev.created_at));
            const isMine = msg.sender_id === currentUserId;
            const showTail =
              !next ||
              next.sender_id !== msg.sender_id ||
              !isSameDay(msgDate, new Date(next.created_at));
            const extraTopGap = prev && prev.sender_id !== msg.sender_id ? "mt-3" : "";

            return (
              <React.Fragment key={msg.id}>
                {showDateDivider && (
                  <div className="flex justify-center py-3">
                    <span className="rounded-full bg-[var(--bg-surface)]/90 border border-[var(--border-subtle)] px-3.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-xs">
                      {formatDateDivider(msg.created_at)}
                    </span>
                  </div>
                )}
                <div className={extraTopGap}>
                  <MessageBubble
                    message={msg}
                    isMine={isMine}
                    showTail={showTail}
                    onOpenMedia={onOpenMedia}
                    onDelete={onDeleteMessage}
                  />
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {showScrollButton && (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-4 start-4 flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-md hover:text-[var(--accent)] transition cursor-pointer"
          aria-label="الانتقال إلى أحدث رسالة"
        >
          <ChevronDown className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

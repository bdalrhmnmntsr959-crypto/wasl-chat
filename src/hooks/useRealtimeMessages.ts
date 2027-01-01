import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { MessageItem } from "@/lib/types";

interface UseRealtimeMessagesOptions {
  conversationId: string | null;
  currentUserId: string;
  onInsert: (message: MessageItem) => void;
  onUpdate: (message: MessageItem) => void;
  onDelete: (messageId: string) => void;
}

export function useRealtimeMessages({
  conversationId,
  currentUserId,
  onInsert,
  onUpdate,
  onDelete,
}: UseRealtimeMessagesOptions) {
  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const msg = payload.new as MessageItem;
          onInsert(msg);
          if (msg.sender_id !== currentUserId) {
            void supabase.rpc("mark_conversation_read", {
              p_conversation_id: conversationId,
            });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          onUpdate(payload.new as MessageItem);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) onDelete(oldRow.id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, onInsert, onUpdate, onDelete]);
}

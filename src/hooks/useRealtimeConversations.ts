import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

interface UseRealtimeSyncOptions {
  userId: string;
  onConversationsChanged: () => void;
  onFriendshipsChanged: () => void;
}

export function useRealtimeConversations({
  userId,
  onConversationsChanged,
  onFriendshipsChanged,
}: UseRealtimeSyncOptions) {
  const convTimer = useRef<number | null>(null);
  const friendTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();

    const scheduleConvRefresh = () => {
      if (convTimer.current) window.clearTimeout(convTimer.current);
      convTimer.current = window.setTimeout(() => {
        onConversationsChanged();
      }, 150);
    };

    const scheduleFriendRefresh = () => {
      if (friendTimer.current) window.clearTimeout(friendTimer.current);
      friendTimer.current = window.setTimeout(() => {
        onFriendshipsChanged();
      }, 150);
    };

    const channel = supabase
      .channel(`sync:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages" },
        scheduleConvRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        scheduleConvRefresh
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "friendships" },
        scheduleFriendRefresh
      )
      .subscribe();

    return () => {
      if (convTimer.current) window.clearTimeout(convTimer.current);
      if (friendTimer.current) window.clearTimeout(friendTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, onConversationsChanged, onFriendshipsChanged]);
}

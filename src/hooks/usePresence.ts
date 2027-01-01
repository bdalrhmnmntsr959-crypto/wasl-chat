import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function usePresence(currentUserId: string): Set<string> {
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(() => new Set([currentUserId]));

  useEffect(() => {
    if (!currentUserId) return;
    const supabase = createClient();

    const setDbStatus = (status: "online" | "away" | "offline") => {
      void supabase.rpc("update_my_presence", { p_status: status });
    };

    const channel = supabase.channel("wasl:presence", {
      config: { presence: { key: currentUserId } },
    });

    const syncState = () => {
      const state = channel.presenceState();
      const ids = new Set<string>(Object.keys(state));
      ids.add(currentUserId);
      setOnlineUsers(ids);
    };

    channel
      .on("presence", { event: "sync" }, syncState)
      .on("presence", { event: "join" }, syncState)
      .on("presence", { event: "leave" }, syncState)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: currentUserId,
            online_at: new Date().toISOString(),
          });
          setDbStatus("online");
        }
      });

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setDbStatus("online");
      }
    }, 60_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        setDbStatus("online");
        void channel.track({
          user_id: currentUserId,
          online_at: new Date().toISOString(),
        });
      } else {
        setDbStatus("away");
      }
    };

    const handleBeforeUnload = () => {
      setDbStatus("offline");
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      setDbStatus("offline");
      window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      void supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  return onlineUsers;
}

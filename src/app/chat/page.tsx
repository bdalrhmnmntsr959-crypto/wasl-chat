import React from "react";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ConversationSummary, CurrentUser, FriendItem } from "@/lib/types";
import { ChatApp } from "@/components/chat/ChatApp";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect("/login?next=/chat");
  }

  // جلب ملف المستخدم الحالي (ينشئه trigger on_auth_user_created تلقائياً)
  const { data: profileData } = await supabase
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  let currentUser = profileData as CurrentUser | null;

  // خط أمان إضافي فقط في حال لم يتوفر السطر لحظياً
  if (!currentUser) {
    const fallbackName =
      (authUser.user_metadata?.display_name as string | undefined) ||
      (authUser.user_metadata?.full_name as string | undefined) ||
      authUser.email?.split("@")[0] ||
      "مستخدم وصل";
    const fallbackUsername =
      `user_${authUser.id.replace(/-/g, "").slice(0, 10)}`.toLowerCase();

    currentUser = {
      id: authUser.id,
      display_name: fallbackName,
      username: fallbackUsername,
      avatar_url: (authUser.user_metadata?.avatar_url as string | undefined) ?? null,
      bio: "",
      email: authUser.email ?? "",
      status: "online",
      last_seen_at: new Date().toISOString(),
      needs_onboarding: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  const [{ data: conversationsData }, { data: friendsData }] = await Promise.all([
    supabase.rpc("get_user_conversations"),
    supabase.rpc("get_friends_list"),
  ]);

  const initialConversations = ((conversationsData as ConversationSummary[]) ?? []).map(
    (c) => ({
      ...c,
      unread_count: Number(c.unread_count ?? 0),
    })
  );

  const initialFriends = (friendsData as FriendItem[]) ?? [];

  return (
    <ChatApp
      initialUser={currentUser}
      initialConversations={initialConversations}
      initialFriends={initialFriends}
    />
  );
}

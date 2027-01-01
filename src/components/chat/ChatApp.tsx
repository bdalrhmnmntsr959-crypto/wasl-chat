"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  ConversationSummary,
  CurrentUser,
  FriendItem,
  LinkPreview,
  MessageItem,
  SearchUserResult,
} from "@/lib/types";
import { extractFirstUrl } from "@/lib/link-utils";
import { uploadChatMedia } from "@/lib/upload";
import { usePresence } from "@/hooks/usePresence";
import { useRealtimeMessages } from "@/hooks/useRealtimeMessages";
import { useRealtimeConversations } from "@/hooks/useRealtimeConversations";
import { Sidebar, type SidebarTab } from "./Sidebar";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { EmptyChatState } from "./EmptyChatState";
import { OnboardingBanner } from "./OnboardingBanner";
import { ProfileModal } from "./ProfileModal";
import { MediaLightbox } from "./MediaLightbox";
import { ToastContainer, type ToastItem, type ToastType } from "@/components/ui/Toast";

const PAGE_SIZE = 40;

interface ChatAppProps {
  initialUser: CurrentUser;
  initialConversations: ConversationSummary[];
  initialFriends: FriendItem[];
}

export function ChatApp({
  initialUser,
  initialConversations,
  initialFriends,
}: ChatAppProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<CurrentUser>(initialUser);
  const [conversations, setConversations] =
    useState<ConversationSummary[]>(initialConversations);
  const [friends, setFriends] = useState<FriendItem[]>(initialFriends);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const [tab, setTab] = useState<SidebarTab>("chats");
  const [profileOpen, setProfileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [lightbox, setLightbox] = useState<{
    type: "image" | "video";
    url: string;
    title?: string;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dragDepthRef = useRef(0);
  const onlineUsers = usePresence(currentUser.id);

  // تحميل تفضيل الوضع الداكن من localStorage
  useEffect(() => {
    const saved = window.localStorage.getItem("wasl-theme");
    const isDark = saved === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("wasl-theme", next ? "dark" : "light");
      return next;
    });
  };

  const pushToast = useCallback((message: string, type: ToastType = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshConversations = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("get_user_conversations");
    if (!error && Array.isArray(data)) {
      setConversations(
        (data as ConversationSummary[]).map((c) => ({
          ...c,
          unread_count: Number(c.unread_count ?? 0),
        }))
      );
    }
  }, []);

  const refreshFriends = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("get_friends_list");
    if (!error && Array.isArray(data)) {
      setFriends(data as FriendItem[]);
    }
  }, []);

  const loadMessagesForConversation = useCallback(
    async (convId: string) => {
      setLoadingMessages(true);
      setSearchOpen(false);
      setSearchQuery("");
      const supabase = createClient();

      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);

      if (error) {
        pushToast("تعذّر تحميل الرسائل. حاول مرة أخرى.", "error");
        setMessages([]);
        setHasMoreMessages(false);
      } else {
        const rows = ((data as MessageItem[]) ?? []).reverse();
        setMessages(rows);
        setHasMoreMessages(rows.length === PAGE_SIZE);
      }
      setLoadingMessages(false);

      // تعليم الرسائل غير المقروءة كمقروءة فور فتح المحادثة
      await supabase.rpc("mark_conversation_read", { p_conversation_id: convId });
      setConversations((prev) =>
        prev.map((c) => (c.conversation_id === convId ? { ...c, unread_count: 0 } : c))
      );
    },
    [pushToast]
  );

  const handleSelectConversation = useCallback(
    (convId: string) => {
      setActiveConversationId(convId);
      void loadMessagesForConversation(convId);
    },
    [loadMessagesForConversation]
  );

  const handleLoadMoreMessages = useCallback(async () => {
    if (!activeConversationId || loadingMore || messages.length === 0) return;
    setLoadingMore(true);
    const oldest = messages[0].created_at;
    const supabase = createClient();

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", activeConversationId)
      .lt("created_at", oldest)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);

    if (!error && Array.isArray(data)) {
      const olderRows = (data as MessageItem[]).reverse();
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = olderRows.filter((m) => !existingIds.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setHasMoreMessages(olderRows.length === PAGE_SIZE);
    }
    setLoadingMore(false);
  }, [activeConversationId, loadingMore, messages]);

  // استقبال الرسائل اللحظية للمحادثة المفتوحة
  const handleRealtimeInsert = useCallback((incoming: MessageItem) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) return prev;
      return [...prev, incoming];
    });
  }, []);

  const handleRealtimeUpdate = useCallback((updated: MessageItem) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
    );
  }, []);

  const handleRealtimeDelete = useCallback((messageId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  useRealtimeMessages({
    conversationId: activeConversationId,
    currentUserId: currentUser.id,
    onInsert: handleRealtimeInsert,
    onUpdate: handleRealtimeUpdate,
    onDelete: handleRealtimeDelete,
  });

  useRealtimeConversations({
    userId: currentUser.id,
    onConversationsChanged: refreshConversations,
    onFriendshipsChanged: refreshFriends,
  });

  const handleStartDirectChat = useCallback(
    async (peerId: string) => {
      try {
        const res = await fetch("/api/conversations/direct", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ peerUserId: peerId }),
        });
        const data = (await res.json()) as { conversationId?: string; error?: string };
        if (!res.ok || !data.conversationId) {
          pushToast(data.error ?? "تعذّر فتح المحادثة.", "error");
          return;
        }
        await refreshConversations();
        setTab("chats");
        setActiveConversationId(data.conversationId);
        void loadMessagesForConversation(data.conversationId);
      } catch {
        pushToast("تعذّر الاتصال بالخادم.", "error");
      }
    },
    [loadMessagesForConversation, pushToast, refreshConversations]
  );

  const handleAddAndChat = useCallback(
    async (target: SearchUserResult) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("add_friend_one_click", {
        p_target_user_id: target.id,
      });

      if (error) {
        pushToast("تعذّر إضافة الصديق. حاول مرة أخرى.", "error");
        return;
      }

      const row = Array.isArray(data) ? data[0] : data;
      const convId = (row as { conversation_id?: string | null } | null)?.conversation_id;
      pushToast(`تمت إضافة ${target.display_name} إلى أصدقائك.`, "success");
      await Promise.all([refreshFriends(), refreshConversations()]);
      if (convId) {
        setTab("chats");
        setActiveConversationId(convId);
        void loadMessagesForConversation(convId);
      }
    },
    [loadMessagesForConversation, pushToast, refreshConversations, refreshFriends]
  );

  const handleRemoveFriend = useCallback(
    async (friendshipId: string) => {
      const supabase = createClient();
      const { error } = await supabase.rpc("remove_friendship", {
        p_friendship_id: friendshipId,
      });
      if (error) {
        pushToast("تعذّر إزالة الصديق.", "error");
        return;
      }
      setFriends((prev) => prev.filter((f) => f.friendship_id !== friendshipId));
      pushToast("تمت إزالة جهة الاتصال.", "info");
    },
    [pushToast]
  );

  // إرسال رسالة نصية أو رابط مع معاينة
  const handleSendText = useCallback(
    async (text: string, linkPreview: LinkPreview | null) => {
      if (!activeConversationId) return;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const hasUrl = Boolean(extractFirstUrl(text));
      const msgType = linkPreview || hasUrl ? "link" : "text";
      const nowIso = new Date().toISOString();

      const optimistic: MessageItem = {
        id: tempId,
        conversation_id: activeConversationId,
        sender_id: currentUser.id,
        type: msgType,
        content: text,
        file_url: null,
        file_bucket: null,
        file_path: null,
        file_name: null,
        file_size: null,
        mime_type: null,
        audio_duration: null,
        link_preview: linkPreview,
        read_at: null,
        created_at: nowIso,
        updated_at: nowIso,
        _pending: true,
      };

      setMessages((prev) => [...prev, optimistic]);
      setSending(true);

      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeConversationId,
          sender_id: currentUser.id,
          type: msgType,
          content: text,
          link_preview: linkPreview,
        })
        .select("*")
        .single();

      setSending(false);

      if (error || !data) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _pending: false, _failed: true } : m))
        );
        pushToast("تعذّر إرسال الرسالة. تحقق من الاتصال.", "error");
        return;
      }

      const persisted = data as MessageItem;
      setMessages((prev) => {
        const withoutDup = prev.filter((m) => m.id !== persisted.id);
        return withoutDup.map((m) => (m.id === tempId ? persisted : m));
      });
      void refreshConversations();
    },
    [activeConversationId, currentUser.id, pushToast, refreshConversations]
  );

  // رفع وإرسال صورة / فيديو / ملف
  const handleSendAttachment = useCallback(
    async (
      file: File,
      category: "image" | "video" | "voice" | "file",
      caption: string
    ) => {
      if (!activeConversationId) return;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const localUrl =
        category === "image" || category === "video" || category === "voice"
          ? URL.createObjectURL(file)
          : undefined;
      const nowIso = new Date().toISOString();

      const optimistic: MessageItem = {
        id: tempId,
        conversation_id: activeConversationId,
        sender_id: currentUser.id,
        type: category,
        content: caption || null,
        file_url: null,
        file_bucket: null,
        file_path: null,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
        audio_duration: null,
        link_preview: null,
        read_at: null,
        created_at: nowIso,
        updated_at: nowIso,
        _pending: true,
        _localUrl: localUrl,
      };

      setMessages((prev) => [...prev, optimistic]);
      setSending(true);

      try {
        const uploaded = await uploadChatMedia({
          conversationId: activeConversationId,
          userId: currentUser.id,
          file,
          fileName: file.name,
          category,
        });

        const supabase = createClient();
        const { data, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: activeConversationId,
            sender_id: currentUser.id,
            type: category,
            content: caption || null,
            file_url: uploaded.fileUrl,
            file_bucket: uploaded.bucket,
            file_path: uploaded.path,
            file_name: uploaded.fileName,
            file_size: uploaded.fileSize,
            mime_type: uploaded.mimeType,
          })
          .select("*")
          .single();

        if (error || !data) throw new Error(error?.message ?? "Insert failed");

        const persisted = data as MessageItem;
        setMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== persisted.id);
          return withoutDup.map((m) =>
            m.id === tempId ? { ...persisted, _localUrl: localUrl } : m
          );
        });
        void refreshConversations();
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _pending: false, _failed: true } : m))
        );
        pushToast(
          err instanceof Error ? err.message : "تعذّر رفع المرفق وإرساله.",
          "error"
        );
      } finally {
        setSending(false);
      }
    },
    [activeConversationId, currentUser.id, pushToast, refreshConversations]
  );

  // رفع وإرسال رسالة صوتية مسجلة
  const handleSendVoice = useCallback(
    async (blob: Blob, durationSeconds: number, mimeType: string) => {
      if (!activeConversationId) return;
      const tempId = `temp-voice-${Date.now()}`;
      const localUrl = URL.createObjectURL(blob);
      const ext = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
      const fileName = `voice-${Date.now()}.${ext}`;
      const nowIso = new Date().toISOString();

      const optimistic: MessageItem = {
        id: tempId,
        conversation_id: activeConversationId,
        sender_id: currentUser.id,
        type: "voice",
        content: null,
        file_url: null,
        file_bucket: "chat-voice-notes",
        file_path: null,
        file_name: fileName,
        file_size: blob.size,
        mime_type: mimeType,
        audio_duration: Math.round(durationSeconds * 10) / 10,
        link_preview: null,
        read_at: null,
        created_at: nowIso,
        updated_at: nowIso,
        _pending: true,
        _localUrl: localUrl,
      };

      setMessages((prev) => [...prev, optimistic]);
      setSending(true);

      try {
        const uploaded = await uploadChatMedia({
          conversationId: activeConversationId,
          userId: currentUser.id,
          file: blob,
          fileName,
          category: "voice",
        });

        const supabase = createClient();
        const { data, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: activeConversationId,
            sender_id: currentUser.id,
            type: "voice",
            file_url: uploaded.fileUrl,
            file_bucket: uploaded.bucket,
            file_path: uploaded.path,
            file_name: uploaded.fileName,
            file_size: uploaded.fileSize,
            mime_type: uploaded.mimeType,
            audio_duration: Math.round(durationSeconds * 10) / 10,
          })
          .select("*")
          .single();

        if (error || !data) throw new Error(error?.message ?? "Insert failed");

        const persisted = data as MessageItem;
        setMessages((prev) => {
          const withoutDup = prev.filter((m) => m.id !== persisted.id);
          return withoutDup.map((m) =>
            m.id === tempId ? { ...persisted, _localUrl: localUrl } : m
          );
        });
        void refreshConversations();
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _pending: false, _failed: true } : m))
        );
        pushToast(
          err instanceof Error ? err.message : "تعذّر إرسال الرسالة الصوتية.",
          "error"
        );
      } finally {
        setSending(false);
      }
    },
    [activeConversationId, currentUser.id, pushToast, refreshConversations]
  );

  const handleDeleteMessage = useCallback(
    async (messageId: string) => {
      const supabase = createClient();
      const target = messages.find((m) => m.id === messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));

      const { error } = await supabase.from("messages").delete().eq("id", messageId);
      if (error) {
        if (target) setMessages((prev) => [...prev, target]);
        pushToast("تعذّر حذف الرسالة.", "error");
        return;
      }

      if (target?.file_bucket && target?.file_path) {
        await supabase.storage.from(target.file_bucket).remove([target.file_path]);
      }
      pushToast("تم حذف الرسالة.", "info");
    },
    [messages, pushToast]
  );

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.rpc("update_my_presence", { p_status: "offline" });
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  // سحب وإفلات الملفات على نافذة المحادثة
  const handleDragEnter = (e: React.DragEvent) => {
    if (!activeConversationId || !e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!activeConversationId || !e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!activeConversationId) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!activeConversationId) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) setDroppedFile(file);
  };

  const activeConversation = conversations.find(
    (c) => c.conversation_id === activeConversationId
  );

  const showMobileChat = Boolean(activeConversationId);

  return (
    <div className="h-dvh w-full flex flex-col bg-[var(--bg-app)] overflow-hidden">
      {/* شريط إكمال الاسم الظاهر عند أول دخول بـ Google OAuth (لا يمنع فتح المحادثات) */}
      {currentUser.needs_onboarding && !bannerDismissed && (
        <OnboardingBanner
          user={currentUser}
          onUpdated={(updated) => {
            setCurrentUser(updated);
            pushToast("تم حفظ اسمك الظاهر بنجاح.", "success");
          }}
          onDismiss={() => setBannerDismissed(true)}
          onError={(msg) => pushToast(msg, "error")}
        />
      )}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* الشريط الجانبي (المحادثات / الأصدقاء / البحث) */}
        <div
          className={`${
            showMobileChat ? "hidden md:flex" : "flex"
          } h-full w-full md:w-auto min-h-0`}
        >
          <Sidebar
            currentUser={currentUser}
            conversations={conversations}
            friends={friends}
            activeConversationId={activeConversationId}
            onlineUsers={onlineUsers}
            tab={tab}
            onTabChange={setTab}
            onSelectConversation={handleSelectConversation}
            onAddAndChat={handleAddAndChat}
            onStartChat={handleStartDirectChat}
            onRemoveFriend={handleRemoveFriend}
            onOpenProfile={() => setProfileOpen(true)}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkMode}
            onError={(msg) => pushToast(msg, "error")}
          />
        </div>

        {/* مساحة المحادثة الرئيسية */}
        <main
          className={`${
            showMobileChat ? "flex" : "hidden md:flex"
          } relative flex-1 min-w-0 min-h-0 flex-col bg-[var(--bg-chat-canvas)]`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {activeConversation ? (
            <>
              <ChatHeader
                conversation={activeConversation}
                isOnline={onlineUsers.has(activeConversation.peer_id)}
                onBackMobile={() => setActiveConversationId(null)}
                searchOpen={searchOpen}
                searchQuery={searchQuery}
                onToggleSearch={() => {
                  setSearchOpen((prev) => {
                    if (prev) setSearchQuery("");
                    return !prev;
                  });
                }}
                onSearchChange={setSearchQuery}
              />

              <MessageList
                messages={messages}
                currentUserId={currentUser.id}
                loading={loadingMessages}
                loadingMore={loadingMore}
                hasMore={hasMoreMessages}
                onLoadMore={handleLoadMoreMessages}
                onOpenMedia={setLightbox}
                onDeleteMessage={handleDeleteMessage}
                peerName={activeConversation.peer_display_name}
                searchQuery={searchQuery}
              />

              <Composer
                sending={sending}
                onSendText={handleSendText}
                onSendAttachment={handleSendAttachment}
                onSendVoice={handleSendVoice}
                onError={(msg) => pushToast(msg, "error")}
                externalDroppedFile={droppedFile}
                onConsumeDroppedFile={() => setDroppedFile(null)}
              />

              {dragActive && (
                <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/85 backdrop-blur-xs text-[var(--accent)]">
                  <UploadCloud className="h-12 w-12" />
                  <p className="text-base font-bold">أفلت الملف هنا لإرفاقه في المحادثة</p>
                </div>
              )}
            </>
          ) : (
            <EmptyChatState onOpenSearch={() => setTab("search")} />
          )}
        </main>
      </div>

      {profileOpen && (
        <ProfileModal
          user={currentUser}
          onClose={() => setProfileOpen(false)}
          onUpdated={setCurrentUser}
          onSignOut={handleSignOut}
          onSuccess={(msg) => pushToast(msg, "success")}
        />
      )}

      {lightbox && (
        <MediaLightbox
          type={lightbox.type}
          url={lightbox.url}
          title={lightbox.title}
          onClose={() => setLightbox(null)}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

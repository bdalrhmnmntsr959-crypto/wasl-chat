export type UserStatus = "online" | "away" | "offline";

export type MessageType = "text" | "voice" | "image" | "video" | "file" | "link";

export type FriendshipStatus = "pending" | "accepted" | "blocked";

export type StorageBucket =
  | "avatars"
  | "chat-images"
  | "chat-videos"
  | "chat-voice-notes"
  | "chat-files";

export interface LinkPreview {
  url: string;
  title: string;
  description?: string;
  image?: string;
  siteName?: string;
  favicon?: string;
}

export interface CurrentUser {
  id: string;
  display_name: string;
  username: string;
  avatar_url: string | null;
  bio: string;
  email: string;
  status: UserStatus;
  last_seen_at: string;
  needs_onboarding: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicUser {
  id: string;
  display_name: string;
  username: string;
  avatar_url: string | null;
  bio: string;
  status: UserStatus;
  last_seen_at: string;
}

export interface SearchUserResult extends PublicUser {
  friendship_id: string | null;
  friendship_status: FriendshipStatus | null;
  friendship_requester_id: string | null;
}

export interface FriendItem {
  friendship_id: string;
  status: FriendshipStatus;
  requester_id: string;
  created_at: string;
  peer_id: string;
  peer_display_name: string;
  peer_username: string;
  peer_avatar_url: string | null;
  peer_bio: string;
  peer_status: UserStatus;
  peer_last_seen_at: string;
  conversation_id: string | null;
}

export interface ConversationSummary {
  conversation_id: string;
  type: "direct";
  last_message_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_message_type: MessageType | null;
  last_message_sender_id: string | null;
  unread_count: number;
  muted: boolean;
  created_at: string;
  peer_id: string;
  peer_display_name: string;
  peer_username: string;
  peer_avatar_url: string | null;
  peer_bio: string;
  peer_status: UserStatus;
  peer_last_seen_at: string;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: MessageType;
  content: string | null;
  file_url: string | null;
  file_bucket: Exclude<StorageBucket, "avatars"> | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  audio_duration: number | null;
  link_preview: LinkPreview | null;
  read_at: string | null;
  created_at: string;
  updated_at: string;
  // حقول محلية للواجهة فقط (Optimistic UI)
  _pending?: boolean;
  _failed?: boolean;
  _localUrl?: string;
}

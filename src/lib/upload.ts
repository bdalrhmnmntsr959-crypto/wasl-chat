import type { MessageType, StorageBucket } from "./types";
import { createClient } from "./supabase/client";

export interface UploadRule {
  bucket: StorageBucket;
  maxBytes: number;
  allowedTypes: string[];
  messageType?: Exclude<MessageType, "text" | "link">;
}

export const UPLOAD_RULES: Record<"image" | "video" | "voice" | "file" | "avatar", UploadRule> = {
  avatar: {
    bucket: "avatars",
    maxBytes: 5 * 1024 * 1024,
    allowedTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  image: {
    bucket: "chat-images",
    maxBytes: 10 * 1024 * 1024,
    allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    messageType: "image",
  },
  video: {
    bucket: "chat-videos",
    maxBytes: 50 * 1024 * 1024,
    allowedTypes: ["video/mp4", "video/webm", "video/quicktime"],
    messageType: "video",
  },
  voice: {
    bucket: "chat-voice-notes",
    maxBytes: 15 * 1024 * 1024,
    allowedTypes: [
      "audio/webm",
      "audio/mp4",
      "audio/x-m4a",
      "audio/mpeg",
      "audio/ogg",
      "audio/wav",
      "audio/aac",
    ],
    messageType: "voice",
  },
  file: {
    bucket: "chat-files",
    maxBytes: 25 * 1024 * 1024,
    allowedTypes: [
      "application/pdf",
      "text/plain",
      "text/csv",
      "application/json",
      "application/zip",
      "application/x-zip-compressed",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ],
    messageType: "file",
  },
};

export function detectAttachmentCategory(file: File): "image" | "video" | "voice" | "file" {
  const mime = normalizeMime(file.type);
  if (UPLOAD_RULES.image.allowedTypes.includes(mime)) return "image";
  if (UPLOAD_RULES.video.allowedTypes.includes(mime)) return "video";
  if (UPLOAD_RULES.voice.allowedTypes.includes(mime)) return "voice";
  return "file";
}

export function normalizeMime(rawMime: string): string {
  return rawMime.split(";")[0].trim().toLowerCase();
}

export function getExtensionForMime(mime: string, fallbackName: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/aac": "aac",
    "application/pdf": "pdf",
    "text/plain": "txt",
    "text/csv": "csv",
    "application/json": "json",
    "application/zip": "zip",
  };
  if (map[mime]) return map[mime];
  const ext = fallbackName.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext && ext.length <= 8 ? ext : "bin";
}

export function validateFile(
  file: File | Blob,
  category: keyof typeof UPLOAD_RULES,
  fileName: string
): { valid: true; normalizedMime: string } | { valid: false; error: string } {
  const rule = UPLOAD_RULES[category];
  const mime = normalizeMime(file.type || (category === "file" ? inferMimeFromExt(fileName) : ""));

  if (file.size === 0) {
    return { valid: false, error: "الملف فارغ ولا يمكن رفعه." };
  }

  if (file.size > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    return { valid: false, error: `حجم الملف يتجاوز الحد المسموح (${maxMb} م.ب).` };
  }

  if (!rule.allowedTypes.includes(mime)) {
    return { valid: false, error: "نوع الملف غير مدعوم في هذه الفئة." };
  }

  return { valid: true, normalizedMime: mime };
}

function inferMimeFromExt(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase();
  const map: Record<string, string> = {
    pdf: "application/pdf",
    txt: "text/plain",
    csv: "text/csv",
    json: "application/json",
    zip: "application/zip",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  };
  return (ext && map[ext]) || "";
}

export interface UploadedAttachment {
  bucket: Exclude<StorageBucket, "avatars">;
  path: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export async function uploadChatMedia(params: {
  conversationId: string;
  userId: string;
  file: File | Blob;
  fileName: string;
  category: "image" | "video" | "voice" | "file";
}): Promise<UploadedAttachment> {
  const { conversationId, userId, file, fileName, category } = params;
  const check = validateFile(file, category, fileName);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const rule = UPLOAD_RULES[category];
  const ext = getExtensionForMime(check.normalizedMime, fileName);
  const uniqueId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `${conversationId}/${userId}/${uniqueId}.${ext}`;

  const supabase = createClient();
  const { error } = await supabase.storage.from(rule.bucket).upload(path, file, {
    contentType: check.normalizedMime,
    cacheControl: "3600",
    upsert: false,
  });

  if (error) {
    throw new Error(`تعذّر رفع الملف: ${error.message}`);
  }

  return {
    bucket: rule.bucket as Exclude<StorageBucket, "avatars">,
    path,
    fileUrl: `storage://${rule.bucket}/${path}`,
    fileName,
    fileSize: file.size,
    mimeType: check.normalizedMime,
  };
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const check = validateFile(file, "avatar", file.name);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const ext = getExtensionForMime(check.normalizedMime, file.name);
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const supabase = createClient();

  const { error } = await supabase.storage.from("avatars").upload(path, file, {
    contentType: check.normalizedMime,
    cacheControl: "3600",
    upsert: true,
  });

  if (error) {
    throw new Error(`تعذّر رفع الصورة الرمزية: ${error.message}`);
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return data.publicUrl;
}

// ذاكرة مؤقتة للروابط الموقّعة للحاويات الخاصة (تنتهي بعد 50 دقيقة)
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

export async function resolveMediaSignedUrl(
  bucket: string | null,
  path: string | null,
  fallbackUrl: string | null
): Promise<string | null> {
  if (!bucket || !path) {
    if (fallbackUrl && !fallbackUrl.startsWith("storage://")) {
      return fallbackUrl;
    }
    return null;
  }

  const cacheKey = `${bucket}:${path}`;
  const cached = signedUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 3600);

  if (error || !data?.signedUrl) {
    return fallbackUrl && !fallbackUrl.startsWith("storage://") ? fallbackUrl : null;
  }

  signedUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt: Date.now() + 50 * 60 * 1000,
  });

  return data.signedUrl;
}

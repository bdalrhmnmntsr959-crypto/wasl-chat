import type { MessageType } from "./types";

const ARABIC_LOCALE = "ar-SA-u-nu-latn";

export function formatMessageTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(ARABIC_LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatConversationTime(isoDate: string | null): string {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (isSameDay(date, now)) {
    return formatMessageTime(isoDate);
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) {
    return "أمس";
  }

  if (diffDays < 7) {
    return new Intl.DateTimeFormat(ARABIC_LOCALE, {
      weekday: "short",
    }).format(date);
  }

  return new Intl.DateTimeFormat(ARABIC_LOCALE, {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function formatDateDivider(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  if (isSameDay(date, now)) return "اليوم";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return "أمس";

  return new Intl.DateTimeFormat(ARABIC_LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(date);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatLastSeen(isoDate: string, isOnline: boolean): string {
  if (isOnline) return "متصل الآن";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "غير متصل";

  const now = new Date();
  const diffMin = Math.floor((now.getTime() - date.getTime()) / 60_000);

  if (diffMin < 1) return "آخر ظهور قبل لحظات";
  if (diffMin < 60) return `آخر ظهور قبل ${diffMin} د`;
  if (isSameDay(date, now)) {
    return `آخر ظهور اليوم ${formatMessageTime(isoDate)}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) {
    return `آخر ظهور أمس ${formatMessageTime(isoDate)}`;
  }

  return `آخر ظهور ${new Intl.DateTimeFormat(ARABIC_LOCALE, {
    day: "numeric",
    month: "short",
  }).format(date)}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "";
  const units = ["بايت", "ك.ب", "م.ب", "ج.ب"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? Math.round(value) : value.toFixed(1)} ${units[idx]}`;
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "و";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
}

export function getMessageTypeLabel(type: MessageType | null): string {
  switch (type) {
    case "voice":
      return "رسالة صوتية";
    case "image":
      return "صورة";
    case "video":
      return "فيديو";
    case "file":
      return "ملف";
    case "link":
      return "رابط";
    default:
      return "رسالة";
  }
}

export function getAvatarColor(seed: string): string {
  const palette = [
    "bg-teal-600",
    "bg-emerald-600",
    "bg-cyan-700",
    "bg-sky-700",
    "bg-indigo-600",
    "bg-amber-600",
    "bg-rose-600",
    "bg-slate-600",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % palette.length;
  }
  return palette[Math.abs(hash) % palette.length];
}

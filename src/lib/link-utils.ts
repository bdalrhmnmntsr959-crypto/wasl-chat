const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;

export function extractFirstUrl(text: string): string | null {
  const match = text.match(URL_REGEX);
  if (!match) return null;
  let candidate = match[0];
  // إزالة علامات الترقيم الملتصقة بنهاية الرابط
  candidate = candidate.replace(/[.,;:!?،؛؟)]+$/, "");
  return isSafeHttpUrl(candidate) ? candidate : null;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function getHostnameLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}

export function isPureUrlMessage(text: string, url: string): boolean {
  return text.trim() === url.trim();
}

export function splitTextWithLinks(text: string): Array<{ type: "text" | "link"; value: string }> {
  const parts: Array<{ type: "text" | "link"; value: string }> = [];
  const globalRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = globalRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    let url = match[0];
    let trailing = "";
    const trimmed = url.replace(/[.,;:!?،؛؟)]+$/, "");
    if (trimmed.length < url.length) {
      trailing = url.slice(trimmed.length);
      url = trimmed;
    }
    if (isSafeHttpUrl(url)) {
      parts.push({ type: "link", value: url });
    } else {
      parts.push({ type: "text", value: url });
    }
    if (trailing) {
      parts.push({ type: "text", value: trailing });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }
  return parts;
}

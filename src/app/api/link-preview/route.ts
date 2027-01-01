import { NextResponse, type NextRequest } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";
import { linkPreviewRequestSchema } from "@/lib/validators";
import { createServerSupabaseClient, hasServerSupabaseEnv } from "@/lib/supabase/server";
import type { LinkPreview } from "@/lib/types";

const MAX_BYTES = 512 * 1024; // 512 KB
const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;

function isPrivateIp(ip: string): boolean {
  const cleanIp = ip.startsWith("::ffff:") ? ip.slice(7) : ip;

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    const lower = cleanIp.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (lower.startsWith("fe80")) return true;
    if (lower.startsWith("ff")) return true;
    return false;
  }

  return true;
}

async function assertSafeRemoteUrl(rawUrl: string): Promise<URL> {
  const url = new URL(rawUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsafe protocol");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Blocked hostname");
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error("Blocked IP");
    return url;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (records.length === 0) throw new Error("Unresolvable host");
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error("Blocked resolved IP");
    }
  }
  return url;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .trim();
}

function extractMetaTag(html: string, keys: string[]): string | undefined {
  const metaRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const propMatch = tag.match(/(?:property|name)=["']([^"']+)["']/i);
    if (!propMatch) continue;
    const key = propMatch[1].toLowerCase();
    if (!keys.includes(key)) continue;
    const contentMatch = tag.match(/content=["']([^"']*)["']/i);
    if (contentMatch?.[1]) {
      return decodeHtmlEntities(contentMatch[1]);
    }
  }
  return undefined;
}

function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return undefined;
  return decodeHtmlEntities(match[1].replace(/\s+/g, " "));
}

function extractFavicon(html: string, baseUrl: URL): string | undefined {
  const linkRegex = /<link\s+[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    if (!/rel=["'][^"']*icon[^"']*["']/i.test(tag)) continue;
    const hrefMatch = tag.match(/href=["']([^"']+)["']/i);
    if (!hrefMatch?.[1]) continue;
    try {
      const resolved = new URL(hrefMatch[1], baseUrl);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        return resolved.toString();
      }
    } catch {
      continue;
    }
  }
  return undefined;
}

function resolveMaybeRelativeUrl(raw: string | undefined, baseUrl: URL): string | undefined {
  if (!raw) return undefined;
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol === "http:" || resolved.protocol === "https:") {
      return resolved.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

async function fetchHtmlSafely(initialUrl: string): Promise<{ html: string; finalUrl: URL }> {
  let currentUrl = await assertSafeRemoteUrl(initialUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "WaslChatLinkPreview/1.0 (+https://wasl.local)",
          Accept: "text/html,application/xhtml+xml",
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error("Redirect limit reached");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await assertSafeRemoteUrl(nextUrl);
      continue;
    }

    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      throw new Error("Unsupported content type");
    }

    const reader = response.body?.getReader();
    if (!reader) {
      return { html: "", finalUrl: currentUrl };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        chunks.push(value);
      }
    }
    await reader.cancel().catch(() => {});

    const merged = new Uint8Array(Math.min(total, MAX_BYTES));
    let offset = 0;
    for (const chunk of chunks) {
      const remaining = merged.byteLength - offset;
      if (remaining <= 0) break;
      const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk;
      merged.set(slice, offset);
      offset += slice.byteLength;
    }

    return {
      html: new TextDecoder("utf-8", { fatal: false }).decode(merged),
      finalUrl: currentUrl,
    };
  }

  throw new Error("Failed to fetch URL");
}

export async function POST(request: NextRequest) {
  if (hasServerSupabaseEnv()) {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "يجب تسجيل الدخول أولاً." }, { status: 401 });
    }
  } else {
    return NextResponse.json({ error: "Supabase غير مُعدّ." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const parsed = linkPreviewRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "رابط غير صالح." },
      { status: 400 }
    );
  }

  try {
    const { html, finalUrl } = await fetchHtmlSafely(parsed.data.url);

    const title =
      extractMetaTag(html, ["og:title", "twitter:title"]) ??
      extractTitle(html) ??
      finalUrl.hostname.replace(/^www\./, "");

    const description = extractMetaTag(html, [
      "og:description",
      "twitter:description",
      "description",
    ]);

    const image = resolveMaybeRelativeUrl(
      extractMetaTag(html, ["og:image", "twitter:image", "twitter:image:src"]),
      finalUrl
    );

    const siteName =
      extractMetaTag(html, ["og:site_name"]) ?? finalUrl.hostname.replace(/^www\./, "");

    const favicon = extractFavicon(html, finalUrl);

    const preview: LinkPreview = {
      url: finalUrl.toString(),
      title: title.slice(0, 140),
      description: description?.slice(0, 260),
      image,
      siteName: siteName.slice(0, 60),
      favicon,
    };

    return NextResponse.json(
      { preview },
      {
        headers: {
          "Cache-Control": "private, max-age=300",
        },
      }
    );
  } catch {
    // إرجاع معاينة أساسية نظيفة بالاسم المضيف عند تعذر الجلب
    const fallbackUrl = new URL(parsed.data.url);
    const fallback: LinkPreview = {
      url: fallbackUrl.toString(),
      title: fallbackUrl.hostname.replace(/^www\./, ""),
      siteName: fallbackUrl.hostname.replace(/^www\./, ""),
    };
    return NextResponse.json({ preview: fallback, fallback: true });
  }
}

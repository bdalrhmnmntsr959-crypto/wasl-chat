import { NextResponse, type NextRequest } from "next/server";
import http, { type IncomingHttpHeaders, type IncomingMessage } from "node:http";
import https from "node:https";
import dns from "node:dns/promises";
import net from "node:net";
import { linkPreviewRequestSchema } from "@/lib/validators";
import { createServerSupabaseClient, hasServerSupabaseEnv } from "@/lib/supabase/server";
import type { LinkPreview } from "@/lib/types";

const MAX_BYTES = 512 * 1024; // 512 KB
const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;

type SafeRemoteUrl = { url: URL; address: string; family: 4 | 6 };
type HtmlResponse = { statusCode: number; headers: IncomingHttpHeaders; body: Buffer };

function isPrivateIp(ip: string): boolean {
  const cleanIp = ip.startsWith("::ffff:") ? ip.slice(7) : ip;

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split(".").map(Number);
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    const lower = cleanIp.toLowerCase();
    if (lower.startsWith("::ffff:")) return true;
    const firstSegment = lower.split(":")[0];
    const first = Number.parseInt(firstSegment || "0", 16);
    if (!Number.isFinite(first) || (first & 0xe000) !== 0x2000) return true;
    if (lower.startsWith("2001:db8:")) return true;
    return false;
  }

  return true;
}

async function assertSafeRemoteUrl(rawUrl: string): Promise<SafeRemoteUrl> {
  const url = new URL(rawUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsafe protocol");
  }

  if (url.username || url.password) throw new Error("Credentials in URL are not allowed");

  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Blocked hostname");
  }

  const family = net.isIP(hostname);
  if (family) {
    if (isPrivateIp(hostname)) throw new Error("Blocked IP");
    return { url, address: hostname, family: family as 4 | 6 };
  }

  const records = await dns.lookup(hostname, { all: true });
  if (records.length === 0) throw new Error("Unresolvable host");
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error("Blocked resolved IP");
    }
  }
  const record = records[0];
  return { url, address: record.address, family: record.family as 4 | 6 };
}

function requestHtmlSafely(target: SafeRemoteUrl): Promise<HtmlResponse> {
  return new Promise((resolve, reject) => {
    const lookup = ((...args: unknown[]) => {
      const callback = args.at(-1);
      if (typeof callback !== "function") throw new Error("Invalid DNS callback");
      const options = args[1];
      if (typeof options === "object" && options !== null && "all" in options && options.all === true) {
        callback(null, [{ address: target.address, family: target.family }]);
      } else {
        callback(null, target.address, target.family);
      }
    }) as NonNullable<http.RequestOptions["lookup"]>;

    const agent = target.url.protocol === "https:"
      ? new https.Agent({ keepAlive: false, lookup })
      : new http.Agent({ keepAlive: false, lookup });
    let settled = false;
    const timeoutAction: { abort?: () => void } = {};
    const timer = setTimeout(() => timeoutAction.abort?.(), TIMEOUT_MS);

    const finish = (error?: Error, response?: HtmlResponse) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      agent.destroy();
      if (error) reject(error);
      else if (response) resolve(response);
      else reject(new Error("Empty upstream response"));
    };

    const onResponse = (response: IncomingMessage) => {
      const statusCode = response.statusCode ?? 0;
      const headers = response.headers;
      response.on("error", (error) => finish(error));
      const contentType = String(headers["content-type"] ?? "");
      if (
        statusCode < 200 || statusCode >= 300 ||
        (!contentType.includes("text/html") && !contentType.includes("application/xhtml"))
      ) {
        finish(undefined, { statusCode, headers, body: Buffer.alloc(0) });
        return;
      }

      const chunks: Buffer[] = [];
      let total = 0;
      response.on("data", (chunk: Buffer | Uint8Array | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        const remaining = MAX_BYTES - total;
        if (remaining <= 0) {
          finish(undefined, { statusCode, headers, body: Buffer.concat(chunks, total) });
          return;
        }
        const slice = buffer.subarray(0, remaining);
        chunks.push(slice);
        total += slice.byteLength;
        if (slice.byteLength < buffer.byteLength) {
          finish(undefined, { statusCode, headers, body: Buffer.concat(chunks, total) });
        }
      });
      response.on("end", () => {
        finish(undefined, { statusCode, headers, body: Buffer.concat(chunks, total) });
      });
    };

    const options: http.RequestOptions = {
      method: "GET",
      agent: agent as http.Agent,
      headers: {
        "User-Agent": "WaslChatLinkPreview/1.0 (+https://wasl.local)",
        Accept: "text/html,application/xhtml+xml",
      },
    };
    const request = target.url.protocol === "https:"
      ? https.request(target.url, { ...options, agent: agent as https.Agent }, onResponse)
      : http.request(target.url, options, onResponse);
    timeoutAction.abort = () => request.destroy(new Error("Upstream request timed out"));
    request.on("error", (error) => finish(error));
    request.end();
  });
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
    const response = await requestHtmlSafely(currentUrl);

    if (response.statusCode >= 300 && response.statusCode < 400) {
      const location = response.headers.location;
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error("Redirect limit reached");
      }
      if (typeof location !== "string") throw new Error("Invalid redirect location");
      const nextUrl = new URL(location, currentUrl.url).toString();
      currentUrl = await assertSafeRemoteUrl(nextUrl);
      continue;
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(`Upstream HTTP ${response.statusCode}`);
    }

    const contentType = String(response.headers["content-type"] ?? "");
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      throw new Error("Unsupported content type");
    }

    return {
      html: new TextDecoder("utf-8", { fatal: false }).decode(response.body),
      finalUrl: currentUrl.url,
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

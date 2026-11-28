import { NextResponse } from "next/server";
import { query, isValidCode } from "@/lib/store";

function deviceOf(ua: string) {
  if (/bot|crawl|spider|preview/i.test(ua)) return "Bot";
  if (/ipad|tablet/i.test(ua)) return "Tablet";
  if (/mobi|android|iphone/i.test(ua)) return "Mobile";
  return ua ? "Desktop" : "";
}

function referrerHost(ref: string | null) {
  if (!ref) return "";
  try {
    return new URL(ref).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isValidCode(code)) return NextResponse.redirect(new URL("/?notfound=1", req.url));

  const [link] = await query<{ id: number; url: string }>(`SELECT id, url FROM links WHERE code = $1`, [code]);
  if (!link) return NextResponse.redirect(new URL(`/?notfound=${encodeURIComponent(code)}`, req.url));

  const ref = referrerHost(req.headers.get("referer"));
  const self = new URL(req.url).hostname;
  await query(`INSERT INTO clicks (link_id, referrer, device) VALUES ($1, $2, $3)`, [
    link.id,
    ref === self ? "" : ref,
    deviceOf(req.headers.get("user-agent") ?? ""),
  ]);
  return NextResponse.redirect(link.url, 307);
}

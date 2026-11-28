import { NextResponse } from "next/server";
import { query, Link, randomCode, isValidCode, normalizeUrl } from "@/lib/store";
import { getUserId } from "@/lib/user";

const LINK_SELECT = `
  SELECT l.id, l.code, l.url, l.created_at,
         COUNT(c.id)::int AS clicks, MAX(c.clicked_at) AS last_click
  FROM links l LEFT JOIN clicks c ON c.link_id = l.id`;

export async function GET() {
  const uid = await getUserId();
  const rows = await query<Link>(
    `${LINK_SELECT} WHERE l.user_id = $1 GROUP BY l.id ORDER BY l.created_at DESC`,
    [uid],
  );
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const uid = await getUserId();
  const body = await req.json().catch(() => ({}));
  const url = normalizeUrl(String(body.url ?? ""));
  if (!url) return NextResponse.json({ error: "Enter a valid http(s) URL" }, { status: 400 });

  const custom = String(body.code ?? "").trim();
  if (custom && !isValidCode(custom))
    return NextResponse.json(
      { error: "Custom alias must be 3–32 letters, numbers, - or _" },
      { status: 400 },
    );

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = custom || randomCode();
    const [row] = await query<{ id: number }>(
      `INSERT INTO links (user_id, code, url) VALUES ($1, $2, $3)
       ON CONFLICT (code) DO NOTHING RETURNING id`,
      [uid, code, url],
    );
    if (row) {
      const [link] = await query<Link>(`${LINK_SELECT} WHERE l.id = $1 GROUP BY l.id`, [row.id]);
      return NextResponse.json(link, { status: 201 });
    }
    if (custom) return NextResponse.json({ error: "That alias is already taken" }, { status: 409 });
  }
  return NextResponse.json({ error: "Could not generate a code, try again" }, { status: 500 });
}

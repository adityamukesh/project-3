import { NextResponse } from "next/server";
import { query } from "@/lib/store";
import { getUserId } from "@/lib/user";

type Ctx = { params: Promise<{ id: string }> };

// Analytics for one link: clicks per day (last 14 days), top referrers, devices.
export async function GET(_req: Request, { params }: Ctx) {
  const uid = await getUserId();
  const { id } = await params;
  const [link] = await query<{ id: number }>(`SELECT id FROM links WHERE id = $1 AND user_id = $2`, [
    Number(id),
    uid,
  ]);
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [daily, referrers, devices] = await Promise.all([
    query<{ day: string; count: number }>(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, COUNT(c.id)::int AS count
       FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') AS d(day)
       LEFT JOIN clicks c ON c.link_id = $1 AND c.clicked_at::date = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [link.id],
    ),
    query<{ name: string; count: number }>(
      `SELECT COALESCE(NULLIF(referrer, ''), 'Direct') AS name, COUNT(*)::int AS count
       FROM clicks WHERE link_id = $1 GROUP BY 1 ORDER BY 2 DESC LIMIT 5`,
      [link.id],
    ),
    query<{ name: string; count: number }>(
      `SELECT COALESCE(NULLIF(device, ''), 'Unknown') AS name, COUNT(*)::int AS count
       FROM clicks WHERE link_id = $1 GROUP BY 1 ORDER BY 2 DESC`,
      [link.id],
    ),
  ]);
  return NextResponse.json({ daily, referrers, devices });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const uid = await getUserId();
  const { id } = await params;
  await query(`DELETE FROM links WHERE id = $1 AND user_id = $2`, [Number(id), uid]);
  return NextResponse.json({ ok: true });
}

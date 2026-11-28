import { cookies } from "next/headers";

// Lightweight anonymous identity: each browser gets its own workspace.
export async function getUserId(): Promise<string> {
  const jar = await cookies();
  let id = jar.get("uid")?.value;
  if (!id) {
    id = crypto.randomUUID();
    jar.set("uid", id, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
  }
  return id;
}

"use client";

import { useEffect, useState } from "react";

type Link = {
  id: number;
  code: string;
  url: string;
  created_at: string;
  clicks: number;
  last_click: string | null;
};
type Stats = {
  daily: { day: string; count: number }[];
  referrers: { name: string; count: number }[];
  devices: { name: string; count: number }[];
};

export default function Home() {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [origin, setOrigin] = useState("");
  const [notFound, setNotFound] = useState<string | null>(null);

  const load = () =>
    fetch("/api/links")
      .then((r) => r.json())
      .then((d) => setLinks(Array.isArray(d) ? d : []));

  useEffect(() => {
    setOrigin(window.location.origin);
    const nf = new URLSearchParams(window.location.search).get("notfound");
    if (nf) {
      setNotFound(nf);
      window.history.replaceState(null, "", "/");
    }
    load().finally(() => setLoading(false));
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  async function shorten(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const res = await fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, code: code || undefined }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Something went wrong");
    setLinks((prev) => [data, ...prev]);
    setUrl("");
    setCode("");
    copy(data);
  }

  function copy(l: Link) {
    navigator.clipboard?.writeText(`${origin}/${l.code}`).catch(() => {});
    setCopied(l.id);
    setTimeout(() => setCopied((c) => (c === l.id ? null : c)), 1500);
  }

  async function toggleStats(id: number) {
    if (openId === id) return setOpenId(null);
    setOpenId(id);
    setStats(null);
    const res = await fetch(`/api/links/${id}`);
    if (res.ok) setStats(await res.json());
  }

  async function remove(id: number) {
    if (!confirm("Delete this link and its analytics?")) return;
    setLinks((prev) => prev.filter((l) => l.id !== id));
    if (openId === id) setOpenId(null);
    await fetch(`/api/links/${id}`, { method: "DELETE" });
  }

  const totalClicks = links.reduce((s, l) => s + l.clicks, 0);
  const top = links.reduce<Link | null>((a, l) => (!a || l.clicks > a.clicks ? l : a), null);
  const host = origin.replace(/^https?:\/\//, "");

  return (
    <main className="min-h-screen bg-gradient-to-b from-violet-50 to-white text-neutral-900 dark:from-neutral-950 dark:to-neutral-950 dark:text-neutral-100">
      <div className="mx-auto max-w-3xl px-4 py-10">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-violet-600 text-xl font-bold text-white">
            ✂
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Snip</h1>
          <p className="mt-1 text-neutral-500">Shorten links and see who clicks them.</p>
        </header>

        {notFound && (
          <p className="mb-4 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            The short link “{notFound}” doesn’t exist.
          </p>
        )}

        <form
          onSubmit={shorten}
          className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
        >
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a long URL, e.g. https://example.com/very/long/path"
            className="w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2.5 outline-none focus:border-violet-500 dark:border-neutral-700"
          />
          <div className="flex flex-wrap gap-2">
            <div className="flex min-w-0 flex-1 items-center rounded-lg border border-neutral-300 focus-within:border-violet-500 dark:border-neutral-700">
              <span className="truncate pl-3 text-sm text-neutral-400">{host || "snip"}/</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="custom-alias (optional)"
                className="min-w-0 flex-1 bg-transparent px-1 py-2.5 outline-none"
              />
            </div>
            <button
              disabled={busy}
              className="rounded-lg bg-violet-600 px-5 py-2.5 font-medium text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {busy ? "Shortening…" : "Shorten"}
            </button>
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
        </form>

        <div className="my-6 grid grid-cols-3 gap-3 text-center">
          {[
            ["Links", links.length],
            ["Total clicks", totalClicks],
            ["Top link", top && top.clicks ? `/${top.code}` : "—"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-xs text-neutral-500">{k}</p>
              <p className="truncate text-lg font-semibold">{v}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <p className="text-center text-neutral-500">Loading…</p>
        ) : !links.length ? (
          <p className="text-center text-neutral-500">No links yet. Shorten your first one above.</p>
        ) : (
          <ul className="space-y-2">
            {links.map((l) => (
              <li
                key={l.id}
                className="rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <a
                      href={`/${l.code}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-violet-600 hover:underline dark:text-violet-400"
                    >
                      {host}/{l.code}
                    </a>
                    <p className="truncate text-sm text-neutral-500">{l.url}</p>
                  </div>
                  <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-sm font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                    {l.clicks} click{l.clicks === 1 ? "" : "s"}
                  </span>
                  <div className="flex gap-1 text-sm">
                    <button onClick={() => copy(l)} className="rounded-lg px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                      {copied === l.id ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={() => toggleStats(l.id)}
                      className="rounded-lg px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      {openId === l.id ? "Hide" : "Stats"}
                    </button>
                    <button
                      onClick={() => remove(l.id)}
                      className="rounded-lg px-2 py-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {openId === l.id && (
                  <div className="border-t border-neutral-200 p-4 dark:border-neutral-800">
                    {!stats ? (
                      <p className="text-sm text-neutral-500">Loading analytics…</p>
                    ) : (
                      <Analytics stats={stats} />
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

function Analytics({ stats }: { stats: Stats }) {
  const max = Math.max(1, ...stats.daily.map((d) => d.count));
  const bars = (items: { name: string; count: number }[]) => {
    const m = Math.max(1, ...items.map((i) => i.count));
    return items.length ? (
      <ul className="space-y-1.5 text-sm">
        {items.map((i) => (
          <li key={i.name}>
            <div className="flex justify-between">
              <span>{i.name}</span>
              <span className="text-neutral-500">{i.count}</span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800">
              <div className="h-full rounded-full bg-violet-500" style={{ width: `${(i.count / m) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-neutral-500">No clicks yet</p>
    );
  };
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium">Clicks · last 14 days</p>
        <div className="flex h-24 items-end gap-1">
          {stats.daily.map((d) => (
            <div key={d.day} className="flex h-full flex-1 items-end" title={`${d.day}: ${d.count}`}>
              <div
                className="w-full rounded-t bg-violet-500/80"
                style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / max) * 100)}%`, opacity: d.count ? 1 : 0.3 }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium">Top referrers</p>
          {bars(stats.referrers)}
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Devices</p>
          {bars(stats.devices)}
        </div>
      </div>
    </div>
  );
}

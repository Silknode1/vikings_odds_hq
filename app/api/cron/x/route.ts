import { cronDenied } from "@/lib/jobs";
import { appWriter } from "@/lib/supabase";
import { vikingsQuery } from "@/lib/x-handles";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const token = process.env.X_BEARER_TOKEN;
  if (!token) {
    return Response.json({ ok: true, ingested: 0, note: "X_BEARER_TOKEN is not set. Posts can still be pushed to /api/ingest/x." });
  }
  const url = new URL("https://api.x.com/2/tweets/search/recent");
  url.searchParams.set("query", vikingsQuery());
  url.searchParams.set("max_results", "20");
  url.searchParams.set("tweet.fields", "created_at,public_metrics");
  url.searchParams.set("expansions", "author_id");
  url.searchParams.set("user.fields", "username,name");
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!res.ok) {
    return Response.json({ ok: false, status: res.status, note: "X did not return posts. Nothing was invented." }, { status: 502 });
  }
  const body = await res.json();
  const users = new Map<string, { username?: string; name?: string }>();
  for (const u of body.includes?.users || []) users.set(u.id, u);
  const posts = (body.data || []).map((t: { id: string; text: string; author_id?: string; created_at?: string; public_metrics?: { like_count?: number; retweet_count?: number; reply_count?: number; impression_count?: number } }) => {
    const user = users.get(t.author_id || "") || {};
    return {
      post_id: t.id,
      handle: user.username || "unknown",
      name: user.name || null,
      text: t.text,
      created_at: t.created_at || null,
      url: user.username ? `https://x.com/${user.username}/status/${t.id}` : null,
      likes: t.public_metrics?.like_count ?? null,
      reposts: t.public_metrics?.retweet_count ?? null,
      replies: t.public_metrics?.reply_count ?? null,
      impressions: t.public_metrics?.impression_count ?? null,
    };
  });
  const db = appWriter();
  if (!db) return Response.json({ ok: true, fetched: posts.length, persisted: 0, note: "No service role key, so posts were not stored." });
  if (!posts.length) return Response.json({ ok: true, fetched: 0, persisted: 0 });
  const { error } = await db.from("x_posts").upsert(posts);
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
  return Response.json({ ok: true, fetched: posts.length, persisted: posts.length });
}

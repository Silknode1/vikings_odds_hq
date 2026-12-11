import { appWriter } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Incoming = {
  id?: string;
  post_id?: string;
  handle?: string;
  name?: string;
  text?: string;
  createdAt?: string;
  created_at?: string;
  url?: string;
  likes?: number;
  reposts?: number;
  replies?: number;
  impressions?: number;
};

export async function POST(req: Request) {
  const secret = process.env.INGEST_SECRET;
  if (!secret || req.headers.get("x-ingest-secret") !== secret) {
    return Response.json({ error: "Send header x-ingest-secret matching INGEST_SECRET." }, { status: 401 });
  }
  const db = appWriter();
  if (!db) return Response.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set." }, { status: 503 });
  const body = (await req.json()) as { posts?: Incoming[] };
  const posts = body.posts || [];
  const rows = posts
    .map((p) => ({
      post_id: String(p.id || p.post_id || ""),
      handle: p.handle || "",
      name: p.name || null,
      text: p.text || "",
      created_at: p.createdAt || p.created_at || null,
      url: p.url || null,
      likes: p.likes ?? null,
      reposts: p.reposts ?? null,
      replies: p.replies ?? null,
      impressions: p.impressions ?? null,
    }))
    .filter((p) => p.post_id && p.handle && p.text);
  if (!rows.length) return Response.json({ error: "posts needs id, handle, and text." }, { status: 400 });
  const { error } = await db.from("x_posts").upsert(rows);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true, upserted: rows.length });
}

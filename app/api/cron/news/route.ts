import { appWriter } from "@/lib/supabase";
import { cronDenied, getJson, saveDocument } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FEEDS = [
  ["Vikings.com", "https://www.vikings.com/rss/news"],
  ["Pro Football Talk", "https://profootballtalk.nbcsports.com/feed/"],
  ["ESPN NFL RSS", "https://www.espn.com/espn/rss/nfl/news"],
  ["Zone Coverage", "https://zonecoverage.com/feed/"],
];

function titles(xml: string, source: string) {
  const out: { id: string; source: string; headline: string; url: string | null; published_at: string | null }[] = [];
  const chunks = xml.split(/<item[\s>]/i).slice(1, 9);
  for (const chunk of chunks) {
    const headline = (chunk.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || "").replace(/<[^>]+>/g, "").trim();
    const url = (chunk.match(/<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i)?.[1] || "").trim();
    const date = (chunk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "").trim();
    if (!headline) continue;
    if (source !== "Vikings.com" && !/viking/i.test(headline + chunk.slice(0, 400))) continue;
    out.push({
      id: `rss-${source}-${headline.slice(0, 80)}`,
      source,
      headline,
      url: url || null,
      published_at: date ? new Date(date).toISOString() : null,
    });
  }
  return out;
}

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const espn = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=30&team=16");
  const articles = ((espn.articles || []) as { headline?: string; description?: string; links?: { web?: { href?: string } }; published?: string }[]).map((a) => ({
    id: `espn-${a.headline?.slice(0, 80)}`,
    source: "ESPN",
    headline: a.headline || "",
    body: a.description || null,
    url: a.links?.web?.href || null,
    published_at: a.published || null,
  }));
  const warnings: string[] = [];
  for (const [name, url] of FEEDS) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        warnings.push(`${name}: HTTP ${res.status}`);
        continue;
      }
      articles.push(...titles(await res.text(), name).map((r) => ({ ...r, body: null })));
    } catch (error) {
      warnings.push(`${name}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  const kept = articles.filter((a) => a.headline);
  const db = appWriter();
  let persisted = 0;
  if (db && kept.length) {
    const { error } = await db.from("articles").upsert(
      kept.map((a) => ({
        id: a.id,
        source: a.source,
        headline: a.headline,
        body: a.body,
        url: a.url,
        published_at: a.published_at,
        updated_at: new Date().toISOString(),
      })),
    );
    if (!error) persisted = kept.length;
  }
  await saveDocument("news_cron_last", { fetchedAt: new Date().toISOString(), count: kept.length, warnings });
  return Response.json({
    ok: true,
    articles: kept.length,
    persisted,
    warnings,
    note: db ? undefined : "Fetched only. SUPABASE_SERVICE_ROLE_KEY is not set, so nothing was stored.",
  });
}

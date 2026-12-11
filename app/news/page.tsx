import { Stat } from "@/components/Stat";
import { news as fixtureNews, type NewsItem } from "@/lib/data";
import { NEWS_FORMULA, sortNews } from "@/lib/news";
import { when } from "@/lib/format";
import { appReader, publicReader } from "@/lib/supabase";
import Link from "next/link";

export const metadata = { title: "The Wire" };
export const dynamic = "force-dynamic";

async function merged(): Promise<{ items: NewsItem[]; posts: number }> {
  const base = (await fixtureNews()).map((n) => ({ ...n, sourceType: n.sourceType || "article" }));
  const extra: NewsItem[] = [];
  let posts = 0;
  const app = appReader();
  if (app) {
    const { data } = await app.from("x_posts").select("post_id, handle, name, text, created_at, url, likes, reposts, replies").order("created_at", { ascending: false }).limit(40);
    for (const row of data || []) {
      posts += 1;
      extra.push({
        id: `x-${row.post_id}`,
        source: "X",
        sourceType: "post",
        handle: row.handle,
        headline: row.name ? `${row.name}: ${row.text}` : row.text,
        body: row.text,
        url: row.url,
        publishedAt: row.created_at,
        likes: row.likes ?? 0,
        reposts: row.reposts ?? 0,
        replies: row.replies ?? 0,
      });
    }
  }
  const pub = publicReader();
  if (pub) {
    try {
      const { data, error } = await pub
        .from("news_items")
        .select("news_id, source, headline, body, url, published_at, team_abbrs")
        .contains("team_abbrs", ["MIN"])
        .order("published_at", { ascending: false })
        .limit(40);
      if (!error && data) {
        const ids = data.map((r) => r.news_id);
        const { data: judged } = await pub.from("jev_judgments").select("news_id, alert_tier, signal").in("news_id", ids);
        const byId = new Map((judged || []).map((j) => [j.news_id, j]));
        for (const r of data) {
          const j = byId.get(r.news_id);
          extra.push({
            id: `db-${r.news_id}`,
            source: r.source || "Supabase",
            headline: r.headline,
            body: r.body,
            url: r.url,
            publishedAt: r.published_at,
            alertTier: j?.alert_tier,
            importance: j ? jevFrom(j.alert_tier, j.signal) : null,
          });
        }
      }
    } catch {
      /* The fantasy tables stay optional. */
    }
  }
  const seen = new Set<string>();
  const items: NewsItem[] = [];
  for (const item of [...extra, ...base]) {
    if (!item.headline) continue;
    const key = (item.url || item.headline).split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return { items, posts };
}

function jevFrom(tier: string | null, signal: unknown) {
  const t = (tier || "").toLowerCase();
  if (/high|alert|red/.test(t)) return 1;
  if (/med/.test(t)) return 0.65;
  if (/low/.test(t)) return 0.3;
  if (signal && typeof signal === "object") {
    const n = Number((signal as { importance?: number; score?: number }).importance ?? (signal as { score?: number }).score);
    if (Number.isFinite(n)) return Math.max(0, Math.min(1, n > 1 ? n / 100 : n));
  }
  return tier ? 0.4 : null;
}

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const sp = await searchParams;
  const sort = sp.sort === "newest" || sp.sort === "popular" ? sp.sort : "default";
  const mergedNews = await merged();
  const items = sortNews(mergedNews.items, sort);
  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-gold">The Wire</p>
        <h1 className="display text-4xl">Vikings news</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          ESPN, Vikings.com, Pro Football Talk, and whatever else answered. Star Tribune returned 429 on this pull and NFL.com’s RSS was not valid XML, so those two are missing rather than filled in.
          X posts land through <code>/api/ingest/x</code>. None are in the fixture yet.
        </p>
        <div className="mt-3 flex gap-2 text-sm">
          {(["default", "newest", "popular"] as const).map((mode) => (
            <Link key={mode} href={mode === "default" ? "/news" : `/news?sort=${mode}`} className={`rounded-full px-3 py-1 ${sort === mode ? "bg-gold text-pitch" : "border border-white/15"}`}>
              {mode === "default" ? "Default" : mode === "newest" ? "Newest" : "Popular"}
            </Link>
          ))}
        </div>
      </header>
      <details className="glass p-4 text-sm text-muted">
        <summary className="cursor-pointer text-ink">Default ranking formula</summary>
        <p className="mt-2">
          <Stat id="news-score" inline value={`half-life ${NEWS_FORMULA.halfLifeHours}h`} />. Score = recency × (1 + {NEWS_FORMULA.hotBoost} × hot). Hot = {NEWS_FORMULA.importanceWeight} × importance + {NEWS_FORMULA.engagementWeight} × engagement.
          Jev’s alert tier replaces the keyword importance when a judgment exists for a Vikings item in <code>public.jev_judgments</code>.
        </p>
      </details>
      {mergedNews.posts === 0 ? (
        <p className="glass p-4 text-sm text-muted">
          No X posts yet. An external job can POST them to <code>/api/ingest/x</code> with the <code>x-ingest-secret</code> header. If <code>X_BEARER_TOKEN</code> is set, the daily cron searches the reporter list directly.
        </p>
      ) : null}
      <ul className="space-y-3">
        {items.map(({ item, hotPin, score, importance }) => (
          <li key={item.id} className="glass p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-muted">
              <span>{item.source}</span>
              {item.handle ? <span>@{item.handle}</span> : null}
              <span>{when(item.publishedAt)}</span>
              {hotPin ? <span className="text-gold">Hot</span> : null}
              {sort === "default" ? <Stat id="news-score" inline value={score.toFixed(2)} label="score" detail={`Importance used: ${importance.toFixed(2)}.`} /> : null}
            </div>
            <a href={item.url || "#"} className="mt-1 block text-lg hover:text-gold" target={item.url ? "_blank" : undefined} rel="noreferrer">
              {item.headline}
            </a>
            {item.body ? <p className="mt-1 line-clamp-3 text-sm text-muted">{item.body}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

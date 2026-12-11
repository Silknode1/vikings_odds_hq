import { cronDenied, getJson, insertSnapshots, saveDocument } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const snaps: Parameters<typeof insertSnapshots>[0] = [];
  const board = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard");
  const week = Number(board?.week?.number || 0);
  for (const ev of (board.events || []) as Record<string, unknown>[]) {
    const comp = ((ev.competitions as Record<string, unknown>[]) || [])[0];
    if (!comp) continue;
    const teams = ((comp.competitors as { team?: { abbreviation?: string }; homeAway?: string }[]) || []).map((c) => c.team?.abbreviation);
    if (!teams.includes("MIN")) continue;
    const odds = ((comp.odds as Record<string, unknown>[]) || [])[0];
    if (!odds) continue;
    snaps.push({
      source: "espn",
      market_key: `game:${ev.id}`,
      label: String(odds.details || ev.shortName || "line"),
      subject: "MIN",
      line: odds.spread == null ? null : Number(odds.spread),
      payload: { total: odds.overUnder, details: odds.details, week, book: (odds.provider as { displayName?: string })?.displayName },
    });
  }

  const search = await getJson("https://gamma-api.polymarket.com/public-search?q=" + encodeURIComponent("Minnesota Vikings"));
  const events = (search?.events || search || []) as { title?: string; markets?: Record<string, unknown>[]; closed?: boolean }[];
  const list = Array.isArray(events) ? events : [];
  let poly = 0;
  for (const ev of list) {
    for (const m of ev.markets || []) {
      if (m.closed === true) continue;
      const prices = typeof m.outcomePrices === "string" ? JSON.parse(m.outcomePrices) : m.outcomePrices;
      const yes = Array.isArray(prices) ? Number(prices[0]) : null;
      if (yes === null || !Number.isFinite(yes) || yes <= 0.01 || yes >= 0.99) continue;
      poly += 1;
      snaps.push({
        source: "polymarket",
        market_key: `poly:${m.id || m.question}`,
        label: String(m.question || ev.title || "Polymarket"),
        subject: "MIN",
        price: yes,
        implied_prob: yes,
        payload: { slug: m.slug },
      });
    }
  }

  let books: unknown = null;
  if (process.env.ODDS_API_KEY) {
    const url = `https://api.the-odds-api.com/v4/sports/americanfootball_nfl/odds?regions=us&markets=h2h,spreads,totals&oddsFormat=american&apiKey=${process.env.ODDS_API_KEY}`;
    books = await getJson(url);
    const rows = (Array.isArray(books) ? books : []) as { id: string; home_team?: string; away_team?: string; bookmakers?: { key: string; markets: { key: string; outcomes: { name: string; price: number; point?: number }[] }[] }[] }[];
    for (const g of rows) {
      const names = `${g.home_team || ""} ${g.away_team || ""}`;
      if (!/minnesota|vikings/i.test(names)) continue;
      for (const book of g.bookmakers || []) {
        snaps.push({
          source: `odds-api:${book.key}`,
          market_key: `books:${g.id}:${book.key}`,
          label: names,
          subject: "MIN",
          payload: book.markets,
        });
      }
    }
  }

  const saved = await insertSnapshots(snaps);
  await saveDocument("odds_cron_last", { fetchedAt: new Date().toISOString(), week, snapshots: snaps.length, polymarketOpen: poly, oddsApi: Boolean(process.env.ODDS_API_KEY) });
  return Response.json({ ok: true, week, snapshots: snaps.length, polymarketOpen: poly, oddsApi: Boolean(books), persist: saved });
}

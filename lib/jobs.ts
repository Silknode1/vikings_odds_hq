import { appWriter } from "@/lib/supabase";

export function cronDenied(req: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization");
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return Response.json({ error: "Set CRON_SECRET before this route will run in production." }, { status: 401 });
    }
    return null;
  }
  if (header !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}

export async function saveDocument(key: string, payload: unknown) {
  const db = appWriter();
  if (!db) return { persisted: false as const, reason: "SUPABASE_SERVICE_ROLE_KEY is not set" };
  const { error } = await db.from("documents").upsert({ key, payload, updated_at: new Date().toISOString() });
  if (error) return { persisted: false as const, reason: error.message };
  return { persisted: true as const };
}

export async function insertSnapshots(
  rows: { source: string; market_key: string; label?: string; subject?: string; price?: number | null; implied_prob?: number | null; line?: number | null; payload?: unknown }[],
) {
  const db = appWriter();
  if (!db || !rows.length) return { persisted: false, reason: db ? "nothing to store" : "SUPABASE_SERVICE_ROLE_KEY is not set" };
  const { error } = await db.from("odds_snapshots").insert(rows.map((r) => ({ ...r, captured_at: new Date().toISOString() })));
  if (error) return { persisted: false, reason: error.message };
  return { persisted: true, count: rows.length };
}

export async function getJson(url: string) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

const ALIAS: Record<string, string> = { LA: "LAR", WAS: "WSH", JAC: "JAX", WSH: "WSH" };

export function canon(abbr?: string | null) {
  if (!abbr) return "";
  const up = abbr.toUpperCase();
  return ALIAS[up] || up;
}

type Side = { abbr: string; name?: string; score: number | null };

function side(comp: { team?: { abbreviation?: string; displayName?: string }; score?: string | number }): Side | null {
  const abbr = canon(comp?.team?.abbreviation);
  if (!abbr) return null;
  const raw = comp.score;
  const score = raw === undefined || raw === null || raw === "" ? null : Number(raw);
  return { abbr, name: comp.team?.displayName, score: Number.isFinite(score as number) ? (score as number) : null };
}

/** Compact one ESPN scoreboard event. Missing odds stay null. */
export function compactEvent(ev: Record<string, unknown>, week: number, season: number) {
  const comp = ((ev.competitions as Record<string, unknown>[] | undefined) || [])[0];
  if (!comp) return null;
  const competitors = (comp.competitors as Record<string, unknown>[]) || [];
  const homeC = competitors.find((c) => c.homeAway === "home");
  const awayC = competitors.find((c) => c.homeAway === "away");
  const home = homeC ? side(homeC as { team?: { abbreviation?: string; displayName?: string }; score?: string }) : null;
  const away = awayC ? side(awayC as { team?: { abbreviation?: string; displayName?: string }; score?: string }) : null;
  if (!home || !away) return null;
  const status = ((comp.status as { type?: { completed?: boolean; state?: string; shortDetail?: string } }) || {}).type || {};
  const odds = ((comp.odds as Record<string, unknown>[]) || [])[0] || {};
  const venue = (comp.venue as { fullName?: string; indoor?: boolean; address?: { city?: string } }) || {};
  return {
    id: String(ev.id),
    season,
    week,
    date: ev.date,
    name: ev.shortName,
    completed: Boolean(status.completed),
    state: status.state,
    detail: status.shortDetail,
    home: home.abbr,
    away: away.abbr,
    homeScore: status.completed ? home.score : null,
    awayScore: status.completed ? away.score : null,
    lineDetail: (odds.details as string) || null,
    total: odds.overUnder == null ? null : Number(odds.overUnder),
    book: ((odds.provider as { displayName?: string }) || {}).displayName || null,
    venue: venue.fullName || null,
    city: venue.address?.city || null,
    indoor: venue.indoor ?? null,
    neutral: Boolean(comp.neutralSite),
  };
}

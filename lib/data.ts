import fs from "fs";
import path from "path";
import { cache } from "react";

const dir = path.join(process.cwd(), "data", "fixtures");
const fileCache = new Map<string, unknown>();

export function fixture<T>(name: string): T {
  if (!fileCache.has(name)) {
    const file = path.join(dir, name);
    fileCache.set(name, JSON.parse(fs.readFileSync(file, "utf8")));
  }
  return fileCache.get(name) as T;
}

export type Fpi = {
  fpi: number | null;
  fpiRank: number | null;
  projWins: number | null;
  projLosses: number | null;
  epaOffense: number | null;
  epaDefense: number | null;
  epaST: number | null;
  pWinDiv: number | null;
  pPlayoffs: number | null;
  pWinConf: number | null;
  pMakeCcg: number | null;
  pWinTitle: number | null;
  sosRank: number | null;
  sosRemainingRank: number | null;
  updated?: string;
};

export type Standing = {
  abbr: string;
  name: string;
  short: string;
  id: string;
  conf: string;
  division: string;
  wins: number;
  losses: number;
  ties: number;
  record: string;
  winPct: number | null;
  pf: number | null;
  pa: number | null;
  diff: number | null;
  streak: string | null;
  seed: number | null;
  clincher: string | null;
  home: string | null;
  road: string | null;
  divRecord: string | null;
  confRecord: string | null;
  fpi: Fpi | null;
};

export type Game = {
  id: string;
  season: number;
  week: number;
  date: string;
  name?: string;
  completed: boolean;
  state?: string;
  detail?: string | null;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  lineHome: number | null;
  lineDetail?: string | null;
  total: number | null;
  book?: string | null;
  mlHome?: string | null;
  mlAway?: string | null;
  mlHomeOpen?: string | null;
  mlAwayOpen?: string | null;
  venue?: string | null;
  city?: string | null;
  indoor?: boolean | null;
  neutral?: boolean;
  weather?: { temp?: number; condition?: string; display?: string; high?: number; precip?: number } | null;
};

export type Injury = {
  team: string;
  teamName?: string;
  player: string;
  position: string | null;
  status: string | null;
  detail?: string | null;
  comment?: string | null;
  date?: string | null;
};

export type NewsItem = {
  id: string;
  source: string;
  sourceType?: string;
  headline: string;
  body?: string | null;
  url?: string | null;
  publishedAt?: string | null;
  image?: string | null;
  likes?: number;
  reposts?: number;
  replies?: number;
  importance?: number | null;
  alertTier?: string | null;
  handle?: string | null;
};

export type Market = {
  question: string;
  eventTitle?: string;
  outcomes?: string[] | null;
  prices?: (number | null)[] | null;
  volume?: number | null;
  closed?: boolean;
  url?: string | null;
  slug?: string | null;
  history?: { t: number; p: number }[];
  endDate?: string | null;
};

export type WeekPoint = {
  week: number;
  offEpa: number | null;
  defEpaAllowed: number | null;
  stEpa: number | null;
  composite: number | null;
  rank: number | null;
};

export type TeamMetric = {
  plays: number;
  offEpa: number | null;
  successOff: number | null;
  passRate: number | null;
  shotgunRate: number | null;
  noHuddleRate: number | null;
  explosiveRate: number | null;
  defEpaAllowed: number | null;
  successDefAllowed: number | null;
  explosiveAllowed: number | null;
  sackRateAllowed: number | null;
  qbHitRateAllowed: number | null;
  pressureRate: null;
  stEpa: number | null;
  stPlays: number;
  rzTrips: number;
  rzTds: number;
  rzTdRate: number | null;
  composite?: number;
  ranks?: { composite?: number; off?: number; def?: number; st?: number; explosive?: number };
  weekly?: WeekPoint[];
  cluster?: number;
  takeaways?: number;
  giveaways?: number;
  turnoverMargin?: number;
};

export type PlayerRow = {
  id: string;
  name: string;
  position: string;
  team: string;
  headshot?: string | null;
  season: { games: number; passYd: number; passTd: number; ints: number; scrimmageYd: number; epa: number; epaPerGame: number | null; ydPerGame: number | null; sacks: number; cpoe: number | null };
  windows: { l1: Window | null; l3: Window | null; l5: Window | null };
  trendYds: number | null;
};

export type Window = {
  games: number;
  fromWeek: number;
  toWeek: number;
  passYd: number | null;
  passTd: number | null;
  ints: number | null;
  cpoe: number | null;
  passEpa: number | null;
  scrimmageYd: number | null;
  epa: number | null;
  sacks: number | null;
  tackles: number | null;
};

export type SideDigest = {
  epaPerPlay: number | null;
  successRate: number | null;
  plays: number | null;
  passPlays: number | null;
  rushPlays: number | null;
  explosive: number | null;
  thirdDown: string | null;
  fourthDown: string | null;
  sacksAllowed: number | null;
  turnovers: number | null;
  espn: Record<string, string>;
};

export type Digest = {
  id: string;
  week: number;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  date: string;
  lineHome: number | null;
  total: number | null;
  teams: Record<string, SideDigest>;
  passers: Record<string, string>;
  winProb: number[];
  scoring: { text: string; q?: number; clock?: string; homeScore?: number; awayScore?: number; team?: string }[];
  keyPlays: { wpa: number; text: string; q?: string; time?: string; team?: string; down?: string }[];
};

export type SimTeam = {
  record: string;
  rating: number;
  fpi: number;
  p_playoffs: number;
  p_div: number;
  p_seed1: number;
  p_win_nfc: number;
  p_win_sb: number;
  exp_wins: number;
  seed_dist: Record<string, number>;
  source: string;
};

async function loadDocument<T>(key: string, file: string): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const keyEnv = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && keyEnv) {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const db = createClient(url, keyEnv, {
        db: { schema: "vikings_app" },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await db.from("documents").select("payload").eq("key", key).maybeSingle();
      if (!error && data && data.payload != null) return data.payload as T;
    } catch {
      /* Fall through to the fixture shipped with the app. */
    }
  }
  return fixture<T>(file);
}

export const standings = cache(() => loadDocument<Standing[]>("teams", "teams.json"));
export const games = cache(() => loadDocument<Game[]>("games", "games.json"));
export const history = cache(() => loadDocument<Game[]>("history", "history.json"));
export const injuries = cache(() => loadDocument<Injury[]>("injuries", "injuries.json"));
export const news = cache(() => loadDocument<NewsItem[]>("articles", "news.json"));
export const markets = cache(async () => {
  const rows = await loadDocument<Market[]>("polymarket", "polymarket.json");
  return rows.filter((m) => m.closed === false && (m.prices || []).some((p) => typeof p === "number" && p > 0.01 && p < 0.99));
});
export const metrics = cache(() =>
  loadDocument<{ method: string; features: string[]; clusters: { id: number; teams: string[]; label: string; passRate: number; shotgunRate: number; noHuddleRate: number }[]; teams: Record<string, TeamMetric> }>(
    "team_metrics",
    "team_metrics.json",
  ),
);
export const players = cache(() => loadDocument<Record<string, PlayerRow[]>>("players", "players.json"));
export const digests = cache(() => loadDocument<Record<string, Digest>>("digests", "digests.json"));
export const qbs = cache(() =>
  loadDocument<{ note: string; qbs: { id: string; name: string; team: string; dropbacks: number; epaPerDropback: number | null; completionPct: number | null; sackRate: number | null; ints: number; sacks: number }[] }>("qbs", "qbs.json"),
);
export const pageData = cache(() => loadDocument<PageData>("page_data", "page_data.json"));
export const simResults = cache(() => loadDocument<SimResults>("sim_results", "sim_results.json"));
export const simState = cache(() => loadDocument<import("@/lib/sim/engine").SimState>("sim_state", "sim_state.json"));
export const metaInfo = cache(() => loadDocument<{ generatedAt: string; warnings: string[]; unavailable: string[] }>("meta", "meta.json"));
export const weatherNext = cache(() => loadDocument<WeatherFixture | null>("weather_next", "weather_next.json"));

export type WeatherFixture = {
  indoor?: boolean;
  venue?: string | null;
  fetchedAt?: string;
  daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; precipitation_probability_max?: number[]; wind_speed_10m_max?: number[]; weather_code?: number[] };
  espnWeather?: Game["weather"];
  note?: string;
};

type PageData = {
  asOf: string;
  nSims: number;
  head: Record<string, number>;
  rounds: { round: string; reach: number; host: number; hostGiven: number }[];
  seedDist: { seed: string; p: number }[];
  bySeed: Record<string, number | string>[];
  finalRecords: Record<string, number | string>[];
  grid: Record<string, number | string>[];
  sched: Record<string, number | string>[];
  rooting: Record<string, number | string>[];
  sfGames: Record<string, number | string>[];
  sfLoss: { l: number; sfRec: string; p: number; s1_14: number | null; s1_13: number | null; s1_all: number }[];
  teams: { team: string; rec: string; s1: number; div: number; nfc: number; sb: number }[];
  s1: Record<string, number>;
  afc: { team: string; p: number }[];
};

type SimResults = {
  generated: string;
  n_sims: number;
  vikings: {
    record_now: string;
    make_playoffs: number;
    win_division: number;
    seed_dist: Record<string, number>;
    rounds: Record<string, { p_reach_round: number; p_host_unconditional: number; p_host_given_reach: number }>;
    p_host_at_least_one: number;
    expected_home_playoff_games: number;
  p_win_nfc: number;
  p_reach_super_bowl?: number;
  p_win_super_bowl: number;
    by_seed: Record<string, { p_seed: number; p_host_any: number; p_host_wc: number; p_host_div: number; p_host_nfcc: number; p_reach_divisional: number; p_reach_nfcc: number; p_reach_sb: number; p_win_sb: number }>;
  };
  nfc_all_teams: Record<string, Omit<SimTeam, "source">>;
  afc_champion_probs: Record<string, number>;
  swing_games_by_p_host_any: Swing[];
  remaining_games: { week: number; away: string; home: string; p_home: number; src: string; line_home: number | null }[];
  vikings_remaining_games: { week: number; game: string; vikings_win_prob: number; prob_source: string }[];
  ratings_neutral_pts: Record<string, number>;
};

export type Swing = {
  game: string;
  p_home_win: number;
  prob_source: string;
  p_host_any_if_home_wins: number;
  p_host_any_if_away_wins: number;
  swing_p_host_any_pts: number;
  p_div_if_home_wins: number;
  p_div_if_away_wins: number;
  swing_p_div_pts: number;
  p_seed1_if_home_wins: number;
  p_seed1_if_away_wins: number;
};

export async function simByTeam(): Promise<Record<string, SimTeam>> {
  const published = await simResults();
  const out: Record<string, SimTeam> = {};
  try {
    const refresh = await loadDocument<{ afc_all_teams?: Record<string, Omit<SimTeam, "source">>; n_sims?: number }>("sim_refresh", "sim_refresh.json");
    for (const [abbr, row] of Object.entries(refresh.afc_all_teams || {})) {
      out[abbr] = { ...row, source: `${(refresh.n_sims || 20000).toLocaleString()} sims, same model` };
    }
  } catch {
    /* refresh is optional */
  }
  for (const [abbr, row] of Object.entries(published.nfc_all_teams)) {
    out[abbr] = { ...row, source: "200,000 sims, Dec 8, 2026" };
  }
  return out;
}

export async function teamByAbbr(abbr: string) {
  return (await standings()).find((t) => t.abbr === abbr) || null;
}

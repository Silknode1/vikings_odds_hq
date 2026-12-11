import { pythagoreanWins, spreadWasDecisive, teamCovered, totalSide, winPct } from "@/lib/football";
import {
  type Digest,
  type Game,
  type PlayerRow,
  digests,
  games,
  history,
  injuries,
  metrics,
  players,
  qbs,
  simByTeam,
  standings,
} from "@/lib/data";
import { TEAM_META } from "@/lib/teams";

const HURT = /out|doubt|question|injur|reserve|suspend|pup|unable/i;

export async function allAbbrs() {
  return (await standings()).map((t) => t.abbr);
}

export async function viewTeam(abbr: string) {
  const table = await standings();
  const team = table.find((t) => t.abbr === abbr);
  if (!team || !TEAM_META[abbr]) return null;
  const seasonGames = (await games()).filter((g) => g.home === abbr || g.away === abbr);
  const past = (await history()).filter((g) => g.completed && (g.home === abbr || g.away === abbr));
  const pct: Record<string, number> = {};
  for (const t of table) {
    const p = winPct(t.wins, t.losses, t.ties);
    if (p !== null) pct[t.abbr] = p;
  }
  const log = seasonGames.map((g) => decorate(abbr, g));
  const withLine = log.filter((g) => g.covered);
  const ats = tally(withLine.map((g) => g.covered!));
  const ouRaw = log.filter((g) => g.ou);
  const overs = ouRaw.filter((g) => g.ou === "over").length;
  const unders = ouRaw.filter((g) => g.ou === "under").length;
  const pushesOu = ouRaw.filter((g) => g.ou === "push").length;
  const decisive = log.filter((g) => g.decisive).length;
  const decided = log.filter((g) => g.result);
  const close = decided.filter((g) => g.margin !== null && g.margin <= 8);
  const closeW = close.filter((g) => g.result === "W").length;
  const closeL = close.filter((g) => g.result === "L").length;
  const closeT = close.filter((g) => g.result === "T").length;
  const gamesPlayed = team.wins + team.losses + team.ties;
  const pyth = team.pf !== null && team.pa !== null ? pythagoreanWins(team.pf, team.pa, gamesPlayed) : null;
  const actual = team.wins + team.ties * 0.5;
  const luck = pyth === null ? null : Math.round((actual - pyth) * 10) / 10;
  const playedOpps: number[] = [];
  const restOpps: number[] = [];
  for (const g of seasonGames) {
    const opp = g.home === abbr ? g.away : g.home;
    if (pct[opp] === undefined) continue;
    (g.completed ? playedOpps : restOpps).push(pct[opp]);
  }
  const mean = (a: number[]) => (a.length ? a.reduce((s, n) => s + n, 0) / a.length : null);
  const margins = decided.filter((g) => g.margin !== null && g.result !== "T") as ((typeof decided)[number] & { margin: number })[];
  const biggestWin = [...margins].filter((g) => g.result === "W").sort((a, b) => b.margin - a.margin)[0] || null;
  const biggestLoss = [...margins].filter((g) => g.result === "L").sort((a, b) => b.margin - a.margin)[0] || null;
  const inj = (await injuries()).filter((i) => i.team === abbr);
  const hurt = inj.filter((i) => HURT.test(`${i.status || ""} ${i.detail || ""}`));
  const notes = inj.filter((i) => !HURT.test(`${i.status || ""} ${i.detail || ""}`) && (i.comment || "").trim());
  const metricPack = await metrics();
  const metric = metricPack.teams[abbr] || null;
  const cluster = metricPack.clusters.find((c) => c.id === metric?.cluster) || null;
  const mates = (cluster?.teams || []).filter((t) => t !== abbr);
  const roster = ((await players())[abbr] || []) as PlayerRow[];
  const trending = [...roster].filter((p) => p.trendYds !== null).sort((a, b) => Math.abs(b.trendYds || 0) - Math.abs(a.trendYds || 0)).slice(0, 5);
  const qbPack = await qbs();
  const passers = qbPack.qbs.filter((q) => q.team === abbr);
  const dig = await digests();
  const vsQb = groupQbs(abbr, log, dig);
  const vikingGames = meetings(abbr, "MIN", seasonGames, past);
  const opponents = [...new Set(seasonGames.map((g) => (g.home === abbr ? g.away : g.home)))];
  const h2h = opponents.map((opp) => ({
    opp,
    games: meetings(abbr, opp, seasonGames, past),
  }));
  const sim = (await simByTeam())[abbr] || null;
  const next = log.find((g) => !g.completed) || null;
  return {
    team,
    meta: TEAM_META[abbr],
    log,
    ats,
    atsN: withLine.length,
    overs,
    unders,
    pushesOu,
    decisive,
    close: { w: closeW, l: closeL, t: closeT, n: close.length },
    pyth,
    luck,
    sosPlayed: mean(playedOpps),
    sosRest: mean(restOpps),
    biggestWin,
    biggestLoss,
    hurt,
    practice: notes.slice(0, 8),
    metric,
    cluster,
    mates,
    roster: roster.slice(0, 8),
    trending,
    passers,
    qbNote: qbPack.note,
    vsQb,
    h2h,
    vikingGames,
    sim,
    next,
    method: metricPack.method,
  };
}

function tally(values: ("yes" | "no" | "push")[]) {
  return {
    yes: values.filter((v) => v === "yes").length,
    no: values.filter((v) => v === "no").length,
    push: values.filter((v) => v === "push").length,
  };
}

export type Decorated = ReturnType<typeof decorate>;

function decorate(abbr: string, g: Game) {
  const isHome = g.home === abbr;
  const opp = isHome ? g.away : g.home;
  const done = g.completed && g.homeScore !== null && g.awayScore !== null;
  const us = done ? (isHome ? g.homeScore! : g.awayScore!) : null;
  const them = done ? (isHome ? g.awayScore! : g.homeScore!) : null;
  const margin = us !== null && them !== null ? Math.abs(us - them) : null;
  const result = us === null || them === null ? null : us > them ? "W" : us < them ? "L" : "T";
  const covered = done && g.lineHome !== null ? teamCovered(isHome, g.homeScore!, g.awayScore!, g.lineHome) : null;
  const decisive = done && g.lineHome !== null ? spreadWasDecisive(g.homeScore!, g.awayScore!, g.lineHome) : null;
  const ou = done && g.total !== null ? totalSide(g.homeScore!, g.awayScore!, g.total) : null;
  const teamLine = g.lineHome === null ? null : isHome ? g.lineHome : -g.lineHome;
  return { ...g, isHome, opp, us, them, margin, result, covered, decisive, ou, teamLine };
}

function meetings(a: string, b: string, season: Game[], past: Game[]) {
  if (a === b) return [];
  return [...past, ...season]
    .filter((g) => g.completed && g.homeScore !== null && ((g.home === a && g.away === b) || (g.home === b && g.away === a)))
    .sort((x, y) => (x.date || "").localeCompare(y.date || ""));
}

function groupQbs(abbr: string, log: Decorated[], dig: Record<string, Digest>) {
  const map = new Map<string, { qb: string; team: string; w: number; l: number; t: number }>();
  for (const g of log) {
    if (!g.completed) continue;
    const d = dig[g.id];
    const qb = d?.passers?.[g.opp];
    if (!qb) continue;
    const key = `${qb}|${g.opp}`;
    const row = map.get(key) || { qb, team: g.opp, w: 0, l: 0, t: 0 };
    if (g.result === "W") row.w += 1;
    else if (g.result === "L") row.l += 1;
    else if (g.result === "T") row.t += 1;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.w + b.l - (a.w + a.l));
}

export async function gameDetail(id: string) {
  const g = (await games()).find((x) => x.id === id) || (await history()).find((x) => x.id === id);
  const d = (await digests())[id];
  if (!g && !d) return null;
  return { game: g || null, digest: d || null };
}

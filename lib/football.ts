/** Odds and record math. Every formula here is the one the glossary describes. */

export function americanToProb(odds: string | number | null | undefined): number | null {
  if (odds === null || odds === undefined || odds === "") return null;
  const raw = String(odds).trim().toUpperCase().replace("EVEN", "+100");
  const v = Number(raw);
  if (!Number.isFinite(v) || v === 0) return null;
  return v > 0 ? 100 / (v + 100) : -v / (-v + 100);
}

export function devig(pHome: number, pAway: number): { home: number; away: number } | null {
  const s = pHome + pAway;
  if (s <= 0) return null;
  return { home: pHome / s, away: pAway / s };
}

export function probToAmerican(p: number | null | undefined): string | null {
  if (p === null || p === undefined || p <= 0.001 || p >= 0.999) return null;
  if (p >= 0.5) return String(Math.round((-100 * p) / (1 - p)));
  return `+${Math.round((100 * (1 - p)) / p)}`;
}

export function teamCovered(isHome: boolean, homeScore: number, awayScore: number, lineHome: number): "yes" | "no" | "push" {
  const margin = isHome ? homeScore - awayScore : awayScore - homeScore;
  const teamLine = isHome ? lineHome : -lineHome;
  const adj = margin + teamLine;
  if (Math.abs(adj) < 1e-6) return "push";
  return adj > 0 ? "yes" : "no";
}

/** True when the straight-up winner and the cover winner are different teams. */
export function spreadWasDecisive(homeScore: number, awayScore: number, lineHome: number) {
  if (homeScore === awayScore) return false;
  const home = teamCovered(true, homeScore, awayScore, lineHome);
  if (home === "push") return false;
  const homeWon = homeScore > awayScore;
  return homeWon !== (home === "yes");
}

export function totalSide(homeScore: number, awayScore: number, total: number): "over" | "under" | "push" {
  const s = homeScore + awayScore;
  if (Math.abs(s - total) < 1e-6) return "push";
  return s > total ? "over" : "under";
}

/** Football Pythagorean wins. Exponent 2.37 is the common football fit. */
export function pythagoreanWins(pointsFor: number, pointsAgainst: number, games: number) {
  if (games <= 0 || pointsFor < 0 || pointsAgainst < 0) return null;
  if (pointsFor === 0 && pointsAgainst === 0) return null;
  const e = 2.37;
  const pf = pointsFor ** e;
  const pa = pointsAgainst ** e;
  return (games * pf) / (pf + pa);
}

export function winPct(wins: number, losses: number, ties: number) {
  const g = wins + losses + ties;
  if (!g) return null;
  return (wins + ties * 0.5) / g;
}

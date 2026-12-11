import type { Game, TeamMetric } from "@/lib/data";
import { devig, americanToProb } from "@/lib/football";

export function ruleBrief(input: {
  vikings: string;
  opponent: string;
  game: Game;
  minWin: number | null;
  minM: TeamMetric | null;
  oppM: TeamMetric | null;
  minRankOff?: number;
  oppRankDef?: number;
  minRankDef?: number;
  oppRankOff?: number;
  injuries: string[];
}) {
  const { game, opponent, minM, oppM } = input;
  const lines: string[] = [];
  const homeP = americanToProb(game.mlHome);
  const awayP = americanToProb(game.mlAway);
  const fair = homeP !== null && awayP !== null ? devig(homeP, awayP) : null;
  const minIsHome = game.home === "MIN";
  const minFair = fair ? (minIsHome ? fair.home : fair.away) : null;
  if (game.lineDetail) {
    lines.push(`The posted line is ${game.lineDetail}${game.total ? `, with a total of ${game.total}` : ""}. ${game.book || "The book on the ESPN feed"} is the only price in this pull.`);
  } else {
    lines.push("ESPN does not have a spread posted for this game yet, so the briefing does not invent one.");
  }
  if (minFair !== null) {
    lines.push(`After removing the vig, the moneyline says Minnesota wins about ${(minFair * 100).toFixed(1)}% of the time. The season model has them at ${input.minWin === null ? "an unpublished" : `${(input.minWin * 100).toFixed(1)}%`} for this specific game.`);
  }
  if (minM?.offEpa != null && oppM?.defEpaAllowed != null) {
    lines.push(
      `Minnesota’s offense is at ${minM.offEpa.toFixed(3)} EPA per play${input.minRankOff ? ` (rank ${input.minRankOff})` : ""}. ${opponent} allows ${oppM.defEpaAllowed.toFixed(3)} EPA per play${input.oppRankDef ? ` (rank ${input.oppRankDef}, lower is better)` : ""}. The offense’s job is to live on the side of the ball where those two numbers overlap: stay ahead of the sticks, because success rate is ${minM.successOff === null ? "unavailable" : `${(minM.successOff * 100).toFixed(1)}%`}.`,
    );
  }
  if (minM?.explosiveRate != null) {
    lines.push(`Explosive plays (20-plus yards) are ${(minM.explosiveRate * 100).toFixed(1)}% of Minnesota’s snaps. If that rate is quiet, the total gets harder to clear even when the line says they should win.`);
  }
  if (minM?.defEpaAllowed != null && oppM?.offEpa != null) {
    lines.push(
      `On defense, Minnesota has allowed ${minM.defEpaAllowed.toFixed(3)} EPA per play${input.minRankDef ? ` (rank ${input.minRankDef})` : ""}. ${opponent}’s offense is at ${oppM.offEpa.toFixed(3)}${input.oppRankOff ? ` (rank ${input.oppRankOff})` : ""}. The thing to avoid is handing back the hidden yards: sack rate allowed is ${minM.sackRateAllowed === null ? "not available" : `${(minM.sackRateAllowed * 100).toFixed(1)}% of dropbacks`}, and turnover margin on the season is ${minM.turnoverMargin ?? "not available"}.`,
    );
  }
  if (minM?.rzTdRate != null) {
    lines.push(`Red-zone touchdown rate is ${(minM.rzTdRate * 100).toFixed(0)}% of trips (${minM.rzTds} of ${minM.rzTrips}). Drives that stall inside the 20 are how a favorite loses a game it was priced to win.`);
  }
  if (input.injuries.length) {
    lines.push(`ESPN’s active injury list for the two clubs, names that are out, doubtful, or questionable: ${input.injuries.join("; ")}.`);
  } else {
    lines.push("Neither club has an Out, Doubtful, or Questionable name on the current ESPN report.");
  }
  lines.push("This briefing only uses figures that are on the page. Blitz rate and coverage shell are not in the play-by-play file, so they are not part of the advice.");
  return lines;
}

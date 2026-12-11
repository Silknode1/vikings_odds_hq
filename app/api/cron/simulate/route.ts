import { simState } from "@/lib/data";
import { cronDenied, saveDocument } from "@/lib/jobs";
import { runScenario } from "@/lib/sim/engine";
import { appWriter } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const state = await simState();
  const result = runScenario({ state, n: 4000, seed: 2026 });
  const summary = {
    n: result.n,
    elapsedMs: result.elapsedMs,
    makePlayoffs: result.makePlayoffs,
    winDivision: result.winDivision,
    winConf: result.winConf,
    winSb: result.winSb,
    seedDist: result.seedDist,
  };
  const db = appWriter();
  let persisted = false;
  if (db) {
    const { error } = await db.from("sim_runs").insert({ n_sims: result.n, seed: 2026, focus: "MIN", summary });
    persisted = !error;
  }
  await saveDocument("sim_weekly_last", { fetchedAt: new Date().toISOString(), summary });
  return Response.json({
    ok: true,
    persisted,
    summary,
    note: "This refresh does not replace the published 200,000-sim desk. It is a weekly check that the same engine still runs.",
  });
}

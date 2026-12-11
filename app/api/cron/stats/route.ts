import { cronDenied, getJson, saveDocument } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const fpi = await getJson("https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/powerindex?limit=40");
  const count = (fpi.items || fpi.teams || []).length || Object.keys(fpi).length;
  const saved = await saveDocument("fpi_live", { fetchedAt: new Date().toISOString(), fpi });
  return Response.json({
    ok: true,
    fpiItems: count,
    persist: saved,
    note: "Play-by-play EPA, success rate, and clusters are rebuilt by scripts/fetch_public_data.py. That file is about 67MB, so it is not downloaded inside this serverless route.",
  });
}

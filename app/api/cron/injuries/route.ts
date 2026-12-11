import { cronDenied, getJson, saveDocument } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const data = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries");
  const teams = (data.injuries || data.teams || []) as { team?: { abbreviation?: string; displayName?: string }; injuries?: { athlete?: { displayName?: string }; status?: string }[] }[];
  const rows = teams.flatMap((t) =>
    (t.injuries || []).map((i) => ({
      team: t.team?.abbreviation || null,
      teamName: t.team?.displayName || null,
      player: i.athlete?.displayName || null,
      status: i.status || null,
    })),
  );
  const saved = await saveDocument("injuries_live", { fetchedAt: new Date().toISOString(), count: rows.length, rows });
  return Response.json({
    ok: true,
    rows: rows.length,
    withTeam: rows.filter((r) => r.team).length,
    persist: saved,
    note: "The page keeps using the processed injuries fixture until that document is replaced by scripts/seed.ts. This route stores the live pull beside it and does not delete the fixture.",
  });
}

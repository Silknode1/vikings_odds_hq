import { compactEvent, cronDenied, getJson, saveDocument } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const denied = cronDenied(req);
  if (denied) return denied;
  const season = 2026;
  const board = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard");
  const week = Number(board?.week?.number || board?.week || 0);
  const events = (board.events || []) as Record<string, unknown>[];
  const games = events.map((ev) => compactEvent(ev, week, season)).filter(Boolean);
  const saved = await saveDocument(`scoreboard_week_${week || "current"}`, { fetchedAt: new Date().toISOString(), week, games });
  const dbNote = saved.persisted ? "stored" : saved.reason;
  const writer = saved.persisted;
  let gameRows = 0;
  if (writer) {
    const { appWriter } = await import("@/lib/supabase");
    const db = appWriter();
    if (db && games.length) {
      const { error } = await db.from("games").upsert(
        games.map((g) => ({
          id: g!.id,
          season,
          week: g!.week,
          home: g!.home,
          away: g!.away,
          data: g,
          updated_at: new Date().toISOString(),
        })),
      );
      if (!error) gameRows = games.length;
    }
  }
  return Response.json({ ok: true, week, events: events.length, compact: games.length, document: dbNote, gameRows });
}

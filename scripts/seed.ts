/**
 * Load fixture JSON into vikings_app.documents and vikings_app.games.
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Does not touch public.*.
 */
import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const root = path.join(process.cwd(), "data", "fixtures");
const files: [string, string][] = [
  ["teams", "teams.json"],
  ["games", "games.json"],
  ["history", "history.json"],
  ["injuries", "injuries.json"],
  ["articles", "news.json"],
  ["polymarket", "polymarket.json"],
  ["team_metrics", "team_metrics.json"],
  ["players", "players.json"],
  ["digests", "digests.json"],
  ["qbs", "qbs.json"],
  ["page_data", "page_data.json"],
  ["sim_results", "sim_results.json"],
  ["sim_state", "sim_state.json"],
  ["meta", "meta.json"],
  ["weather_next", "weather_next.json"],
  ["sim_refresh", "sim_refresh.json"],
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Nothing was written.");
    process.exit(1);
  }
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: "vikings_app" },
  });
  for (const [docKey, file] of files) {
    const payload = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
    const { error } = await db.from("documents").upsert({ key: docKey, payload, updated_at: new Date().toISOString() });
    if (error) throw new Error(`${docKey}: ${error.message}`);
    console.log("document", docKey);
  }
  const games = JSON.parse(fs.readFileSync(path.join(root, "games.json"), "utf8")) as {
    id: string;
    season: number;
    week: number;
    home: string;
    away: string;
  }[];
  for (let i = 0; i < games.length; i += 100) {
    const slice = games.slice(i, i + 100).map((g) => ({
      id: g.id,
      season: g.season,
      week: g.week,
      home: g.home,
      away: g.away,
      data: g,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await db.from("games").upsert(slice);
    if (error) throw new Error(`games: ${error.message}`);
  }
  console.log("games", games.length);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

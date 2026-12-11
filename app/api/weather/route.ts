import { weatherFor } from "@/lib/weather";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const team = (url.searchParams.get("team") || "").toUpperCase();
  const date = url.searchParams.get("date") || "";
  if (!/^[A-Z]{2,3}$/.test(team) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json({ error: "team and date=YYYY-MM-DD are required" }, { status: 400 });
  }
  const report = await weatherFor(team, date);
  return Response.json(report);
}

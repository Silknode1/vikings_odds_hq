import { games, markets, metaInfo, pageData, standings, injuries } from "@/lib/data";
import { line } from "@/lib/format";

export type Tick = { id: string; text: string; href?: string };

export async function buildTicker(): Promise<Tick[]> {
  const min = (await standings()).find((t) => t.abbr === "MIN");
  const page = await pageData();
  const next = (await games()).find((g) => !g.completed && (g.home === "MIN" || g.away === "MIN"));
  const items: Tick[] = [];
  if (min) {
    items.push({
      id: "rec",
      text: `Vikings ${min.record} · NFC No. ${min.seed ?? "—"} · ${min.streak || "streak n/a"}`,
      href: "/teams/min",
    });
  }
  if (next) {
    const fav = next.lineDetail || `home ${line(next.lineHome)}`;
    items.push({
      id: "line",
      text: `TNF ${next.away} @ ${next.home} · ${fav} · total ${next.total ?? "—"} · ML ${next.mlAway ?? "—"} / ${next.mlHome ?? "—"}`,
      href: "/odds",
    });
  }
  items.push({
    id: "host",
    text: `Model: host a playoff game ${page.head.hostAny.toFixed(1)}%`,
    href: "/",
  });
  items.push({
    id: "div",
    text: `Win NFC North ${page.head.div.toFixed(1)}% · No. 1 seed ${page.head.s1.toFixed(2)}%`,
    href: "/",
  });
  items.push({
    id: "sb",
    text: `Win NFC ${page.head.winNfc.toFixed(1)}% · Win Super Bowl ${page.head.winSb.toFixed(1)}%`,
    href: "/odds",
  });
  for (const m of await markets()) {
    const hist = m.history || [];
    const yes = m.prices?.[0];
    if (yes === null || yes === undefined) continue;
    const prev = hist.length > 2 ? hist[hist.length - 2].p : null;
    const arrow = prev === null ? "" : yes > prev ? " ▲" : yes < prev ? " ▼" : "";
    items.push({
      id: m.slug || m.question,
      text: `Polymarket · ${m.question} Yes ${(yes * 100).toFixed(1)}%${arrow}`,
      href: m.url || "/odds",
    });
  }
  const hurt = (await injuries()).filter((i) => i.team === "MIN" && /out|doubt|question/i.test(i.status || ""));
  if (hurt[0]) items.push({ id: "inj", text: `Injury · ${hurt[0].player} ${hurt[0].status}`, href: "/teams/min" });
  items.push({ id: "asof", text: `Sim as of ${page.asOf} · feeds ${(await metaInfo()).generatedAt.slice(0, 16)} UTC`, href: "/explain/monte-carlo" });
  return items;
}

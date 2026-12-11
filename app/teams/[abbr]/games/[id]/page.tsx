import { LineChart } from "@/components/ui";
import { Stat } from "@/components/Stat";
import { gameDetail } from "@/lib/team-view";
import { line, pct, when } from "@/lib/format";
import { espnGame, logo } from "@/lib/teams";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ abbr: string; id: string }> }) {
  const { id } = await params;
  const found = await gameDetail(id);
  if (!found?.game && !found?.digest) return { title: "Game" };
  const g = found.game;
  const d = found.digest;
  return { title: g ? `${g.away} at ${g.home}` : `${d?.away} at ${d?.home}` };
}

export default async function GamePage({ params }: { params: Promise<{ abbr: string; id: string }> }) {
  const { abbr, id } = await params;
  const found = await gameDetail(id);
  if (!found || (!found.game && !found.digest)) notFound();
  const g = found.game;
  const d = found.digest;
  const home = g?.home || d?.home || "";
  const away = g?.away || d?.away || "";
  const homeSide = d?.teams[home];
  const awaySide = d?.teams[away];
  const wp = d?.winProb || [];

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        <Link href={`/teams/${abbr}`} className="text-gold">← {abbr.toUpperCase()}</Link>
      </p>
      <header className="glass p-5">
        <p className="text-xs uppercase tracking-[0.16em] text-gold">Week {g?.week || d?.week} · {when(g?.date || d?.date)}</p>
        <h1 className="display mt-1 flex flex-wrap items-center gap-3 text-3xl">
          <img src={logo(away)} alt="" width={36} height={36} />
          {away} {g?.awayScore ?? d?.awayScore ?? ""}
          <span className="text-muted">at</span>
          {home} {g?.homeScore ?? d?.homeScore ?? ""}
          <img src={logo(home)} alt="" width={36} height={36} />
        </h1>
        <p className="mt-2 text-sm">
          <Stat id="spread" inline value={g?.lineDetail || line(g?.lineHome ?? d?.lineHome ?? null)} />
          <span className="mx-2 text-muted">·</span>
          <Stat id="total" inline value={g?.total ?? d?.total ?? "—"} label="total" />
          <span className="mx-2 text-muted">·</span>
          {g?.venue || "venue not on the feed"}
          {g?.indoor === true ? " · indoor" : g?.indoor === false ? " · outdoor" : ""}
        </p>
        <a className="mt-2 inline-block text-sm text-gold" href={espnGame(id)}>ESPN game page</a>
      </header>

      {homeSide && awaySide ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Efficiency</h2>
          <p className="text-sm text-muted">EPA and success rate are nflverse scrimmage plays. Yards, time of possession, and the red-zone line are ESPN’s box score. Third-down counts can differ by a snap because the two feeds define a conversion differently. Both are labeled.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th></th>
                  <th>{away}</th>
                  <th>{home}</th>
                </tr>
              </thead>
              <tbody>
                <Row label="EPA/play" id="off-epa" a={fmt(awaySide.epaPerPlay, 3)} h={fmt(homeSide.epaPerPlay, 3)} />
                <Row label="Success rate" id="success-rate" a={rate(awaySide.successRate)} h={rate(homeSide.successRate)} />
                <Row label="Plays (pbp)" id="off-epa" a={awaySide.plays ?? "—"} h={homeSide.plays ?? "—"} />
                <Row label="Pass / rush plays" id="pass-rate" a={`${awaySide.passPlays ?? "—"} / ${awaySide.rushPlays ?? "—"}`} h={`${homeSide.passPlays ?? "—"} / ${homeSide.rushPlays ?? "—"}`} />
                <Row label="Explosive (20+)" id="explosive" a={awaySide.explosive ?? "—"} h={homeSide.explosive ?? "—"} />
                <Row label="PBP 3rd down" id="success-rate" a={awaySide.thirdDown || "—"} h={homeSide.thirdDown || "—"} />
                <Row label="ESPN 3rd down" id="success-rate" a={awaySide.espn.thirdDownEff || "—"} h={homeSide.espn.thirdDownEff || "—"} />
                <Row label="PBP 4th down" id="success-rate" a={awaySide.fourthDown || "—"} h={homeSide.fourthDown || "—"} />
                <Row label="ESPN 4th down" id="success-rate" a={awaySide.espn.fourthDownEff || "—"} h={homeSide.espn.fourthDownEff || "—"} />
                <Row label="Sacks allowed" id="sack-rate" a={awaySide.sacksAllowed ?? "—"} h={homeSide.sacksAllowed ?? "—"} />
                <Row label="Turnovers (pbp)" id="turnover-margin" a={awaySide.turnovers ?? "—"} h={homeSide.turnovers ?? "—"} />
                <Row label="ESPN turnovers" id="turnover-margin" a={awaySide.espn.turnovers || "—"} h={homeSide.espn.turnovers || "—"} />
                <Row label="Time of possession" id="record" a={awaySide.espn.possessionTime || "—"} h={homeSide.espn.possessionTime || "—"} />
                <Row label="Yards" id="off-epa" a={awaySide.espn.totalYards || "—"} h={homeSide.espn.totalYards || "—"} />
                <Row label="Yards / play" id="off-epa" a={awaySide.espn.yardsPerPlay || "—"} h={homeSide.espn.yardsPerPlay || "—"} />
                <Row label="Red zone (ESPN)" id="red-zone" a={awaySide.espn.redZoneAttempts || "—"} h={homeSide.espn.redZoneAttempts || "—"} />
                <Row label="Listed passer" id="qb-dropback" a={d?.passers[away] || "—"} h={d?.passers[home] || "—"} />
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="text-sm text-muted">No play-by-play digest for this game. Score and line are above if ESPN had them.</p>
      )}

      {wp.length > 2 ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Home win probability</h2>
          <LineChart labels={wp.map((_, i) => String(i + 1))} series={[{ name: `${home} win%`, color: "#f0c14d", data: wp.map((p) => p * 100) }]} />
          <p className="text-xs text-muted">
            <Stat id="win-prob" inline value={`${wp.length} points`} /> along ESPN’s series. Vertical scale is percent.
          </p>
        </section>
      ) : null}

      {d?.scoring?.length ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Scoring</h2>
          <ol className="mt-2 space-y-2 text-sm">
            {d.scoring.map((p, i) => (
              <li key={i}>
                Q{p.q} {p.clock} · {p.team} · {p.text} · {p.awayScore}–{p.homeScore}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {d?.keyPlays?.length ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Largest win-probability swings</h2>
          <ul className="mt-2 space-y-2 text-sm">
            {d.keyPlays.map((p, i) => (
              <li key={i}>
                <Stat id="win-prob" inline value={pct(Math.abs(p.wpa) * 100)} label="WPA" /> Q{p.q} {p.time} · {p.team} · {p.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function fmt(n: number | null | undefined, digits: number) {
  if (n === null || n === undefined) return "—";
  return n.toFixed(digits);
}
function rate(n: number | null | undefined) {
  if (n === null || n === undefined) return "—";
  return pct(n * 100);
}
function Row({ label, id, a, h }: { label: string; id: string; a: React.ReactNode; h: React.ReactNode }) {
  return (
    <tr>
      <td>{label}</td>
      <td><Stat id={id} value={a} /></td>
      <td><Stat id={id} value={h} /></td>
    </tr>
  );
}

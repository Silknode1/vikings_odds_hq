import { LineChart } from "@/components/ui";
import { Stat } from "@/components/Stat";
import { viewTeam } from "@/lib/team-view";
import { line, pct, signed, when } from "@/lib/format";
import { espnGame, logo, pfrTeam } from "@/lib/teams";
import Link from "next/link";
import { notFound } from "next/navigation";

export async function TeamProfile({ abbr }: { abbr: string }) {
  const view = await viewTeam(abbr);
  if (!view) notFound();
  const { team, meta, metric } = view;
  const weekly = metric?.weekly || [];
  return (
    <div className="space-y-6">
      <header className="glass p-5 md:p-7">
        <div className="flex flex-wrap items-center gap-4">
          <img src={logo(team.abbr)} alt="" width={64} height={64} />
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-gold">{team.division}</p>
            <h1 className="display text-4xl">{team.name}</h1>
            <p className="text-muted">
              <Stat id="record" inline value={team.record} abbr={team.abbr} />
              <span className="mx-2">·</span>
              <Stat id="seed" inline value={team.seed ? `No. ${team.seed}` : "—"} label="seed" abbr={team.abbr} />
              <span className="mx-2">·</span>
              <Stat id="streak" inline value={team.streak || "—"} abbr={team.abbr} />
              {team.clincher ? (
                <>
                  <span className="mx-2">·</span>
                  <Stat id="clincher" inline value={team.clincher} abbr={team.abbr} />
                </>
              ) : null}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <Stat id="div-record" label="Division" value={team.divRecord || "—"} abbr={team.abbr} />
          <Stat id="conf-record" label="Conference" value={team.confRecord || "—"} abbr={team.abbr} />
          <Stat id="point-diff" label="Point diff" value={signed(team.diff, 0)} abbr={team.abbr} />
          <Stat id="record" label="Home" value={team.home || "—"} abbr={team.abbr} />
          <Stat id="record" label="Road" value={team.road || "—"} abbr={team.abbr} />
          <a className="self-end text-gold" href={pfrTeam(team.abbr)}>Pro-Football-Reference</a>
        </div>
        {view.next ? (
          <p className="mt-4 text-sm">
            Next: Week {view.next.week} {view.next.isHome ? "vs" : "at"} {view.next.opp} · {when(view.next.date)} ·{" "}
            <Stat id="spread" inline value={view.next.lineDetail || line(view.next.teamLine)} abbr={team.abbr} />
          </p>
        ) : (
          <p className="mt-4 text-sm text-muted">No remaining regular-season game on the ESPN calendar.</p>
        )}
      </header>

      {view.sim ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">January odds</h2>
          <p className="text-xs text-muted">{view.sim.source}. “Win conference” is the NFC or AFC title. A separate “win a playoff game” probability is not stored, so it is not shown.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat id="model-prob" label="Playoffs" value={pct(view.sim.p_playoffs)} abbr={team.abbr} source={view.sim.source} />
            <Stat id="model-prob" label="Division" value={pct(view.sim.p_div)} abbr={team.abbr} />
            <Stat id="bye-value" label="No. 1 / bye" value={pct(view.sim.p_seed1, view.sim.p_seed1 < 1 ? 2 : 1)} abbr={team.abbr} />
            <Stat id="model-prob" label="Win conference" value={pct(view.sim.p_win_nfc, view.sim.p_win_nfc < 1 ? 2 : 1)} abbr={team.abbr} />
            <Stat id="model-prob" label="Win Super Bowl" value={pct(view.sim.p_win_sb, view.sim.p_win_sb < 1 ? 2 : 1)} abbr={team.abbr} />
          </div>
        </section>
      ) : null}

      {team.fpi ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">ESPN FPI</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat id="fpi" label="FPI" value={`${team.fpi.fpi?.toFixed(1) ?? "—"}`} abbr={team.abbr} source={team.fpi.fpiRank ? `Rank ${team.fpi.fpiRank}` : undefined} />
            <Stat id="fpi" label="Offense pts" value={team.fpi.epaOffense?.toFixed(1) ?? "—"} abbr={team.abbr} />
            <Stat id="fpi" label="Defense pts" value={team.fpi.epaDefense?.toFixed(1) ?? "—"} abbr={team.abbr} />
            <Stat id="fpi" label="Special teams pts" value={team.fpi.epaST?.toFixed(1) ?? "—"} abbr={team.abbr} />
            <Stat id="fpi-prob" label="FPI division" value={team.fpi.pWinDiv === null ? "—" : pct(team.fpi.pWinDiv)} abbr={team.abbr} />
            <Stat id="fpi-prob" label="FPI playoffs" value={team.fpi.pPlayoffs === null ? "—" : pct(team.fpi.pPlayoffs)} abbr={team.abbr} />
            <Stat id="fpi-prob" label="FPI CCG" value={team.fpi.pMakeCcg === null ? "—" : pct(team.fpi.pMakeCcg)} abbr={team.abbr} />
            <Stat id="fpi-prob" label="FPI Super Bowl" value={team.fpi.pWinTitle === null ? "—" : pct(team.fpi.pWinTitle)} abbr={team.abbr} />
          </div>
        </section>
      ) : null}

      {metric && metric.plays > 0 ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Play-by-play profile</h2>
          <p className="mt-1 text-sm text-muted">{view.method}</p>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat id="composite" label="Composite" value={metric.composite?.toFixed(3) ?? "—"} abbr={team.abbr} source={metric.ranks?.composite ? `Rank ${metric.ranks.composite}` : undefined} />
            <Stat id="off-epa" label="Off EPA/play" value={metric.offEpa?.toFixed(3) ?? "—"} abbr={team.abbr} source={metric.ranks?.off ? `Rank ${metric.ranks.off}` : undefined} />
            <Stat id="def-epa" label="EPA allowed" value={metric.defEpaAllowed?.toFixed(3) ?? "—"} abbr={team.abbr} source={metric.ranks?.def ? `Rank ${metric.ranks.def} (lower is better)` : undefined} />
            <Stat id="st-epa" label="ST EPA/play" value={metric.stEpa?.toFixed(3) ?? "—"} abbr={team.abbr} source={`${metric.stPlays} kicks`} />
            <Stat id="success-rate" label="Success rate" value={metric.successOff === null ? "—" : pct(metric.successOff * 100)} abbr={team.abbr} />
            <Stat id="success-rate" label="Success allowed" value={metric.successDefAllowed === null ? "—" : pct(metric.successDefAllowed * 100)} abbr={team.abbr} />
            <Stat id="explosive" label="Explosive rate" value={metric.explosiveRate === null ? "—" : pct(metric.explosiveRate * 100)} abbr={team.abbr} />
            <Stat id="explosive" label="Explosive allowed" value={metric.explosiveAllowed === null ? "—" : pct(metric.explosiveAllowed * 100)} abbr={team.abbr} />
            <Stat id="red-zone" label="Red-zone TDs" value={metric.rzTdRate === null ? "—" : `${metric.rzTds}/${metric.rzTrips}`} abbr={team.abbr} />
            <Stat id="sack-rate" label="Sack rate allowed" value={metric.sackRateAllowed === null ? "—" : pct(metric.sackRateAllowed * 100)} abbr={team.abbr} />
            <Stat id="qb-hit-rate" label="QB hit rate allowed" value={metric.qbHitRateAllowed === null ? "—" : pct(metric.qbHitRateAllowed * 100)} abbr={team.abbr} />
            <Stat id="turnover-margin" label="Turnover margin" value={signed(metric.turnoverMargin ?? null, 0)} abbr={team.abbr} source={`${metric.takeaways ?? "—"} takeaways, ${metric.giveaways ?? "—"} giveaways`} />
            <Stat id="pass-rate" label="Pass rate" value={metric.passRate === null ? "—" : pct(metric.passRate * 100)} abbr={team.abbr} />
            <Stat id="shotgun" label="Shotgun" value={metric.shotgunRate === null ? "—" : pct(metric.shotgunRate * 100)} abbr={team.abbr} />
            <Stat id="no-huddle" label="No-huddle" value={metric.noHuddleRate === null ? "—" : pct(metric.noHuddleRate * 100)} abbr={team.abbr} />
            <Stat id="pythagorean" label="Pythagorean wins" value={view.pyth === null ? "—" : view.pyth.toFixed(1)} abbr={team.abbr} />
            <Stat id="pythagorean" label="Luck index" value={view.luck === null ? "—" : signed(view.luck)} abbr={team.abbr} detail="Actual wins, with ties as half, minus Pythagorean wins. Positive means more wins than the points suggest." />
            <Stat id="close-game" label="One-score games" value={`${view.close.w}-${view.close.l}${view.close.t ? `-${view.close.t}` : ""}`} abbr={team.abbr} />
            <Stat id="sos" label="SOS played" value={view.sosPlayed === null ? "—" : pct(view.sosPlayed * 100)} abbr={team.abbr} />
            <Stat id="sos" label="SOS remaining" value={view.sosRest === null ? "—" : pct(view.sosRest * 100)} abbr={team.abbr} />
          </div>
          {weekly.length > 1 ? (
            <div className="mt-5">
              <h3 className="text-sm uppercase tracking-[0.14em] text-muted">Season-to-date, by week</h3>
              <LineChart
                labels={weekly.map((w) => `W${w.week}`)}
                series={[
                  { name: "Composite", color: "#f0c14d", data: weekly.map((w) => w.composite) },
                  { name: "Offense EPA", color: "#c4b5fd", data: weekly.map((w) => w.offEpa) },
                  { name: "EPA allowed", color: "#fb7185", data: weekly.map((w) => w.defEpaAllowed) },
                ]}
              />
            </div>
          ) : null}
          {view.cluster ? (
            <p className="mt-4 text-sm">
              <Stat id="cluster" inline value={view.cluster.label} abbr={team.abbr} />
              <span className="mt-1 block text-muted">Similar tendencies: {view.mates.map((m) => m).join(", ") || "none"}</span>
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="glass p-5">
        <h2 className="display text-2xl">Against the number</h2>
        <p className="mt-1 text-sm">
          <Stat id="ats" inline value={`${view.ats.yes}–${view.ats.no}–${view.ats.push}`} label="ATS" abbr={team.abbr} />
          <span className="mx-2 text-muted">on {view.atsN} closing lines</span>
          <Stat id="ou" inline value={`${view.overs}–${view.unders}–${view.pushesOu}`} label="O/U" abbr={team.abbr} />
          <span className="mx-2 text-muted">·</span>
          <Stat id="spread-decisive" inline value={String(view.decisive)} label="spreads that flipped the result" abbr={team.abbr} />
        </p>
        {(view.biggestWin || view.biggestLoss) && (
          <p className="mt-2 text-sm text-muted">
            {view.biggestWin ? <>Biggest win: Week {view.biggestWin.week} vs {view.biggestWin.opp}, {view.biggestWin.us}–{view.biggestWin.them}. </> : null}
            {view.biggestLoss ? <>Biggest loss: Week {view.biggestLoss.week} vs {view.biggestLoss.opp}, {view.biggestLoss.us}–{view.biggestLoss.them}.</> : null}
          </p>
        )}
        <div className="mt-3 overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Wk</th>
                <th>Opp</th>
                <th>Score</th>
                <th>Line</th>
                <th>Cover</th>
                <th>Total</th>
                <th>O/U</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {view.log.map((g) => (
                <tr key={g.id}>
                  <td>{g.week}</td>
                  <td>{g.isHome ? "vs" : "@"} {g.opp}</td>
                  <td>{g.result ? `${g.result} ${g.us}–${g.them}` : when(g.date, false)}</td>
                  <td>{g.teamLine === null ? "—" : line(g.teamLine)}</td>
                  <td>{g.covered === "yes" ? "Cover" : g.covered === "no" ? "Miss" : g.covered === "push" ? "Push" : "—"}{g.decisive ? " · flip" : ""}</td>
                  <td>{g.total ?? "—"}</td>
                  <td>{g.ou || "—"}</td>
                  <td>{g.completed ? <Link className="text-gold" href={`/teams/${team.abbr.toLowerCase()}/games/${g.id}`}>Dive</Link> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass p-5">
          <h2 className="display text-2xl">Injuries</h2>
          {view.hurt.length === 0 ? <p className="mt-2 text-sm text-muted">No Out, Doubtful, or Questionable names in the ESPN report.</p> : null}
          <ul className="mt-2 space-y-2 text-sm">
            {view.hurt.map((i) => (
              <li key={`${i.player}-${i.date}`}>
                <Stat id="injury" inline value={`${i.player}${i.position ? ` · ${i.position}` : ""}`} label={i.status || ""} abbr={team.abbr} detail={i.comment || i.status || ""} />
                {i.comment ? <p className="text-muted">{i.comment}</p> : null}
              </li>
            ))}
          </ul>
          {view.practice.length ? (
            <>
              <h3 className="mt-4 text-xs uppercase tracking-[0.14em] text-muted">Practice notes</h3>
              <ul className="mt-2 space-y-2 text-sm text-muted">
                {view.practice.map((i) => (
                  <li key={`${i.player}-p`}>
                    {i.player}: {i.comment}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
        <div className="glass p-5">
          <h2 className="display text-2xl">Recent form</h2>
          <p className="text-xs text-muted">Per game. A window is hidden when the player has not appeared that many times. Trend is L3 scrimmage yards minus the season per-game average.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>L1</th>
                  <th>L3</th>
                  <th>L5</th>
                  <th>Trend</th>
                </tr>
              </thead>
              <tbody>
                {(view.trending.length ? view.trending : view.roster.slice(0, 5)).map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-normal">{p.name} · {p.position}</td>
                    <td><WindowCell w={p.windows.l1} abbr={team.abbr} /></td>
                    <td><WindowCell w={p.windows.l3} abbr={team.abbr} /></td>
                    <td><WindowCell w={p.windows.l5} abbr={team.abbr} /></td>
                    <td>{p.trendYds === null ? "—" : <Stat id="player-window" value={signed(p.trendYds)} abbr={team.abbr} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {view.passers.length ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Quarterbacks on dropbacks</h2>
          <p className="text-sm text-muted">{view.qbNote}</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Passer</th>
                  <th>Dropbacks</th>
                  <th>EPA</th>
                  <th>Comp%</th>
                  <th>Sack%</th>
                  <th>INT</th>
                </tr>
              </thead>
              <tbody>
                {view.passers.map((q) => (
                  <tr key={q.id}>
                    <td>{q.name}</td>
                    <td><Stat id="qb-dropback" value={String(q.dropbacks)} abbr={team.abbr} /></td>
                    <td><Stat id="qb-dropback" value={q.epaPerDropback?.toFixed(3) ?? "—"} abbr={team.abbr} /></td>
                    <td><Stat id="qb-dropback" value={q.completionPct === null ? "—" : pct(q.completionPct * 100)} abbr={team.abbr} /></td>
                    <td><Stat id="qb-dropback" value={q.sackRate === null ? "—" : pct(q.sackRate * 100)} abbr={team.abbr} /></td>
                    <td>{q.ints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="glass p-5">
        <h2 className="display text-2xl">Head-to-head, 2024–2026</h2>
        <p className="text-sm text-muted">Scores and closing lines when ESPN still has them. No line means the feed did not include one.</p>
        <div className="mt-3 space-y-4">
          {view.h2h.map(({ opp, games: rows }) => (
            <div key={opp}>
              <p className="text-sm font-semibold">{meta.nick} vs {opp}</p>
              {rows.length === 0 ? <p className="text-sm text-muted">No meeting in the 2024–2026 scoreboards.</p> : null}
              <ul className="text-sm text-muted">
                {rows.map((g) => (
                  <li key={`${g.season}-${g.id}`}>
                    {g.season} Wk {g.week}: {g.away} {g.awayScore} @ {g.home} {g.homeScore}
                    {g.lineDetail ? ` · ${g.lineDetail}` : ""}
                    {g.total ? ` · total ${g.total}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {view.vsQb.length ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">Against the passer who was listed</h2>
          <p className="text-sm text-muted">ESPN’s passing leader for the opponent that week. That is usually the starter, and the label stays “listed passer” because the feed does not mark a starter flag.</p>
          <ul className="mt-2 text-sm">
            {view.vsQb.map((q) => (
              <li key={`${q.qb}-${q.team}`}>
                vs {q.qb} ({q.team}): {q.w}–{q.l}{q.t ? `–${q.t}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-sm text-muted">
        Home stadium on file: {meta.stadium}, {meta.roof}. {meta.city}. Notes beyond the ESPN clincher, streak, and injury report are not stored. A comments table exists for later (`vikings_app.team_notes`) and is empty until someone writes one.
      </p>
    </div>
  );
}

function WindowCell({ w, abbr }: { w: { scrimmageYd: number | null; epa: number | null } | null; abbr: string }) {
  if (!w || w.scrimmageYd === null) return <>—</>;
  return <Stat id="player-window" value={`${w.scrimmageYd.toFixed(0)} yds`} abbr={abbr} detail={w.epa === null ? undefined : `EPA per game in the window: ${w.epa.toFixed(2)}.`} />;
}

export function GameLink({ id }: { id: string }) {
  return <a href={espnGame(id)}>ESPN</a>;
}

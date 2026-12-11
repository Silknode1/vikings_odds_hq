import { CountUp, HBars } from "@/components/ui";
import { Stat } from "@/components/Stat";
import { games, pageData, simResults, standings } from "@/lib/data";
import { pct, when } from "@/lib/format";
import { logo } from "@/lib/teams";
import Link from "next/link";

export const revalidate = 3600;

export default async function HomePage() {
  const page = await pageData();
  const sim = await simResults();
  const min = (await standings()).find((t) => t.abbr === "MIN")!;
  const next = (await games()).find((g) => !g.completed && (g.home === "MIN" || g.away === "MIN"));
  const v = sim.vikings;
  const bye = v.by_seed["1"];
  const seed2 = v.by_seed["2"];
  const head = [
    { id: "model-prob", label: "Host a playoff game", value: page.head.hostAny, digits: 1, detail: "Share of simulations in which Minnesota hosts at least one of the wild-card, divisional, or NFC Championship games." },
    { id: "model-prob", label: "Win the NFC North", value: page.head.div, digits: 1, detail: "Share of simulations in which Minnesota finishes as the NFC North winner, seeds 1–4." },
    { id: "bye-value", label: "No. 1 seed", value: page.head.s1, digits: 2, detail: "Share of simulations in which Minnesota earns the bye. It is rare in this run." },
    { id: "model-prob", label: "Win the NFC", value: page.head.winNfc, digits: 1, detail: "Share of simulations in which Minnesota wins the NFC Championship." },
    { id: "model-prob", label: "Win the Super Bowl", value: page.head.winSb, digits: 1, detail: "Share of simulations in which Minnesota wins a neutral-site Super Bowl against the simulated AFC champion." },
    { id: "model-prob", label: "Make the playoffs", value: page.head.makePlayoffs, digits: 1, detail: "Share of simulations in which Minnesota finishes as a seed 1 through 7." },
  ];

  return (
    <div className="space-y-6">
      <section className="glass lift p-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">Week 14 · {page.asOf}</p>
            <h1 className="display mt-2 text-4xl md:text-6xl">
              {min.record}
              <span className="text-gold"> · </span>
              No. {min.seed}
            </h1>
            <p className="mt-2 max-w-xl text-muted">
              The NFC’s sixth seed, with a Thursday night in Foxborough and five games left to climb. The tiles are the Dec 8 simulation,{" "}
              <Stat id="monte-carlo" inline value={`${page.nSims.toLocaleString()} seasons`} />.
            </p>
          </div>
          {next ? (
            <Link href="/scouting" className="glass lift block min-w-[16rem] p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-muted">{next.detail || when(next.date)}</p>
              <p className="mt-1 flex items-center gap-2 text-lg">
                <img src={logo(next.away)} alt="" width={28} height={28} />
                {next.away} at {next.home}
                <img src={logo(next.home)} alt="" width={28} height={28} />
              </p>
              <p className="mt-2 text-sm">
                <Stat id="spread" inline value={next.lineDetail || "line not posted"} abbr="MIN" />
                <span className="mx-2 text-muted">·</span>
                <Stat id="total" inline value={next.total ?? "—"} label="total" />
              </p>
              <p className="mt-1 text-sm text-gold">Scouting report →</p>
            </Link>
          ) : null}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          {head.map((h) => (
            <div key={h.label} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <Stat
                id={h.id}
                label={h.label}
                detail={h.detail}
                source="200,000 sims · Dec 8, 2026"
                value={<CountUp value={h.value} digits={h.digits} suffix="%" />}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="glass p-5">
          <h2 className="display text-2xl">Seed distribution</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Where the 200,000 seasons finished. Miss means out of the bracket.</p>
          <HBars rows={page.seedDist.map((s) => ({ label: String(s.seed), value: Number(s.p) }))} />
          <p className="mt-3 text-sm text-muted">
            Expected home playoff games{" "}
            <Stat id="model-prob" inline value={v.expected_home_playoff_games.toFixed(2)} detail="Average number of home playoff games across all simulations, including the ones that miss the tournament." />.
          </p>
        </div>
        <div className="glass p-5">
          <h2 className="display text-2xl">Host, by round</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Round</th>
                  <th>Play / reach</th>
                  <th>Host</th>
                  <th>Host if there</th>
                </tr>
              </thead>
              <tbody>
                {page.rounds.map((r) => (
                  <tr key={r.round}>
                    <td>{r.round}</td>
                    <td><Stat id="model-prob" value={pct(r.reach)} detail={`${r.round}: share of simulations in which Minnesota is in this round. For the wild card, the published run counts playing the game, so a bye is not included.`} /></td>
                    <td><Stat id="model-prob" value={pct(r.host)} detail={`Unconditional chance Minnesota hosts the ${r.round}.`} /></td>
                    <td><Stat id="model-prob" value={pct(r.hostGiven)} detail={`Among the simulations that reach the ${r.round}, the share Minnesota hosts.`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="glass p-5">
        <h2 className="display text-2xl">What the bye is worth</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Same roster, different January address. In this run a 1 seed wins the Super Bowl{" "}
          <Stat id="bye-value" inline value={pct(bye?.p_win_sb)} /> of the time and a 2 seed wins it{" "}
          <Stat id="bye-value" inline value={pct(seed2?.p_win_sb)} />. That gap is the bye, for this team, in this model.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Seed</th>
                <th>How often</th>
                <th>Host any</th>
                <th>Host WC</th>
                <th>Host div</th>
                <th>Host NFCCG</th>
                <th>Reach SB</th>
                <th>Win SB</th>
              </tr>
            </thead>
            <tbody>
              {page.bySeed.map((row) => (
                <tr key={String(row.seed)}>
                  <td>#{String(row.seed)}</td>
                  <td><Stat id="model-prob" value={pct(Number(row.pSeed), Number(row.pSeed) < 1 ? 2 : 1)} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.hostAny))} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.hostWc))} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.hostDiv))} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.hostNfcc))} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.reachSb))} /></td>
                  <td><Stat id="bye-value" value={pct(Number(row.winSb))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="glass p-5">
          <h2 className="display text-2xl">Final-record paths</h2>
          <p className="mt-1 text-sm text-muted">Minnesota is 9–3 with five to play. Rows under 5% of simulations are left out of this table.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Finish</th>
                  <th>Chance</th>
                  <th>Division</th>
                  <th>No. 1</th>
                  <th>Host any</th>
                  <th>Win NFC</th>
                </tr>
              </thead>
              <tbody>
                {page.finalRecords.map((row) => (
                  <tr key={String(row.rec)}>
                    <td>{String(row.rec)}</td>
                    <td><Stat id="model-prob" value={pct(Number(row.p))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.div))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.s1), Number(row.s1) < 1 ? 2 : 1)} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.hostAny))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.winNfc))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="glass p-5">
          <h2 className="display text-2xl">Detroit in Week 15, Chicago in Week 18</h2>
          <p className="mt-1 text-sm text-muted">The two division games that still sit on the calendar, crossed.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Path</th>
                  <th>Chance</th>
                  <th>Division</th>
                  <th>Host</th>
                  <th>Playoffs</th>
                  <th>NFC</th>
                </tr>
              </thead>
              <tbody>
                {page.grid.map((row) => (
                  <tr key={String(row.scn)}>
                    <td className="whitespace-normal">{String(row.scn)}</td>
                    <td><Stat id="model-prob" value={pct(Number(row.p))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.div))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.hostAny))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.playoffs))} /></td>
                    <td><Stat id="model-prob" value={pct(Number(row.winNfc))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="glass p-5">
        <h2 className="display text-2xl">What a No. 1 seed actually requires</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Minnesota wins out in <Stat id="model-prob" inline value={pct(page.s1.pWinOut)} /> of simulations. San Francisco drops at least three of its last five in{" "}
          <Stat id="model-prob" inline value={pct(page.s1.pSfGe3)} />. Both happen together in <Stat id="model-prob" inline value={pct(page.s1.joint, 2)} />.
          Even then the 1 seed is not automatic. Cells are the chance of the 1 seed given that Minnesota win total and that many San Francisco losses.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>SF losses left</th>
                <th>SF record</th>
                <th>How often</th>
                <th>MIN 14 wins → No. 1</th>
                <th>MIN 13 wins → No. 1</th>
                <th>No. 1 overall</th>
              </tr>
            </thead>
            <tbody>
              {page.sfLoss.map((row) => (
                <tr key={row.l}>
                  <td>{row.l}</td>
                  <td>{row.sfRec}</td>
                  <td><Stat id="model-prob" value={pct(row.p)} /></td>
                  <td><Stat id="model-prob" value={row.s1_14 === null ? "—" : pct(row.s1_14)} /></td>
                  <td><Stat id="model-prob" value={row.s1_13 === null ? "—" : pct(row.s1_13)} /></td>
                  <td><Stat id="model-prob" value={pct(row.s1_all, 2)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="glass p-5">
          <h2 className="display text-2xl">Minnesota’s remaining games</h2>
          <p className="mt-1 text-sm text-muted">Win and loss columns are the model’s host-a-game chance and division chance if that result happens.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Wk</th>
                  <th>Game</th>
                  <th>Win%</th>
                  <th>Host if W</th>
                  <th>Host if L</th>
                  <th>Div if W</th>
                  <th>Div if L</th>
                </tr>
              </thead>
              <tbody>
                {page.sched.map((row) => (
                  <tr key={String(row.week)}>
                    <td>{String(row.week)}</td>
                    <td>{String(row.opp)}</td>
                    <td><Stat id="model-prob" value={pct(Number(row.winProb))} /></td>
                    <td><Stat id="swing" value={pct(Number(row.hostWin))} /></td>
                    <td><Stat id="swing" value={pct(Number(row.hostLose))} /></td>
                    <td><Stat id="swing" value={pct(Number(row.divWin))} /></td>
                    <td><Stat id="swing" value={pct(Number(row.divLose))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link href="/what-if" className="mt-4 inline-block text-sm text-gold">
            Lock these in the What If Machine →
          </Link>
        </div>
        <div className="glass p-5">
          <h2 className="display text-2xl">Rooting guide</h2>
          <p className="mt-1 text-sm text-muted">Who to pull for if the goal is a home playoff game. San Francisco rows are aimed at the 1 seed instead.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="data">
              <thead>
                <tr>
                  <th>Game</th>
                  <th>Root</th>
                  <th>Host if they win</th>
                  <th>Host otherwise</th>
                </tr>
              </thead>
              <tbody>
                {page.rooting.map((row) => (
                  <tr key={String(row.game)}>
                    <td>Wk {String(row.week)} {String(row.game)}</td>
                    <td>{String(row.root)}</td>
                    <td><Stat id="swing" value={pct(Number(row.hostRoot))} /></td>
                    <td><Stat id="swing" value={pct(Number(row.hostOther))} /></td>
                  </tr>
                ))}
                {page.sfGames.map((row) => (
                  <tr key={`sf-${row.game}`}>
                    <td>Wk {String(row.week)} {String(row.game)} · 1 seed</td>
                    <td>{String(row.root)}</td>
                    <td><Stat id="swing" value={`${Number(row.s1Root).toFixed(2)}% No. 1`} detail="Chance Minnesota is the 1 seed if the rooted side wins." /></td>
                    <td><Stat id="swing" value={`${Number(row.s1Other).toFixed(2)}%`} detail="Chance Minnesota is the 1 seed if the other side wins." /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="glass p-5">
        <h2 className="display text-2xl">Biggest swings for a home game</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Game</th>
                <th>Home win%</th>
                <th>Host if home wins</th>
                <th>Host if away wins</th>
                <th>Swing</th>
              </tr>
            </thead>
            <tbody>
              {sim.swing_games_by_p_host_any.slice(0, 8).map((g) => (
                <tr key={g.game}>
                  <td>{g.game}</td>
                  <td><Stat id="model-prob" value={pct(g.p_home_win * 100)} source={g.prob_source} /></td>
                  <td><Stat id="swing" value={pct(g.p_host_any_if_home_wins)} /></td>
                  <td><Stat id="swing" value={pct(g.p_host_any_if_away_wins)} /></td>
                  <td><Stat id="swing" value={pct(g.swing_p_host_any_pts)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="glass p-5">
        <h2 className="display text-2xl">The race, in one line</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Team</th>
                <th>Now</th>
                <th>No. 1</th>
                <th>Division</th>
                <th>Win NFC</th>
                <th>Win SB</th>
              </tr>
            </thead>
            <tbody>
              {page.teams.map((t) => (
                <tr key={t.team}>
                  <td>{t.team}</td>
                  <td>{t.rec}</td>
                  <td><Stat id="model-prob" value={pct(t.s1)} /></td>
                  <td><Stat id="model-prob" value={pct(t.div)} /></td>
                  <td><Stat id="model-prob" value={pct(t.nfc)} /></td>
                  <td><Stat id="model-prob" value={pct(t.sb)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          AFC champions in this run, top of the pile:{" "}
          {page.afc.map((t, i) => (
            <span key={t.team}>
              {i ? " · " : ""}
              {t.team} <Stat id="model-prob" inline value={pct(t.p)} />
            </span>
          ))}
        </p>
      </section>
    </div>
  );
}

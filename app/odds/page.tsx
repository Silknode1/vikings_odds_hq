import { Move, Spark } from "@/components/ui";
import { Stat } from "@/components/Stat";
import { games, markets, pageData, simResults, standings } from "@/lib/data";
import { americanToProb, devig, probToAmerican } from "@/lib/football";
import { line, pct, when } from "@/lib/format";
import { logo } from "@/lib/teams";

export const metadata = { title: "The Board" };
export const revalidate = 3600;

export default async function OddsPage() {
  const minGames = (await games()).filter((g) => g.home === "MIN" || g.away === "MIN");
  const upcoming = minGames.filter((g) => !g.completed);
  const page = await pageData();
  const sim = await simResults();
  const fpi = (await standings()).find((t) => t.abbr === "MIN")?.fpi;
  const live = await markets();
  const futures = [
    { label: "Host a playoff game", p: page.head.hostAny / 100 },
    { label: "Win the division", p: page.head.div / 100 },
    { label: "No. 1 seed", p: page.head.s1 / 100 },
    { label: "Win the NFC", p: page.head.winNfc / 100 },
    { label: "Reach the Super Bowl", p: (sim.vikings.p_reach_super_bowl ?? sim.vikings.p_win_nfc) / 100 },
    { label: "Win the Super Bowl", p: page.head.winSb / 100 },
  ];

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-gold">The Board</p>
        <h1 className="display text-4xl md:text-5xl">Prices, and what they mean</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          DraftKings lines come through ESPN. One book is what that feed carries, so other books are hidden rather than invented. Model prices are fair odds from the simulation, not a sportsbook. Polymarket is a traded Yes price. Arrows compare the latest history point with the one before it.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="display text-2xl">Minnesota’s remaining games</h2>
        {upcoming.map((g) => {
          const homeP = americanToProb(g.mlHome);
          const awayP = americanToProb(g.mlAway);
          const fair = homeP !== null && awayP !== null ? devig(homeP, awayP) : null;
          const openH = americanToProb(g.mlHomeOpen);
          const openA = americanToProb(g.mlAwayOpen);
          const minIsHome = g.home === "MIN";
          const minFair = fair ? (minIsHome ? fair.home : fair.away) : null;
          const minOpen = minIsHome ? openH : openA;
          const minNow = minIsHome ? homeP : awayP;
          return (
            <article key={g.id} className="glass p-4">
              <div className="flex flex-wrap items-center gap-3">
                <img src={logo(g.away)} alt="" width={32} height={32} />
                <div>
                  <p className="text-lg">{g.away} at {g.home}</p>
                  <p className="text-xs text-muted">{when(g.date)} · {g.book || "DraftKings via ESPN"} · {g.venue}</p>
                </div>
                <img src={logo(g.home)} alt="" width={32} height={32} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat id="spread" label="Spread" abbr="MIN" value={g.lineDetail || line(g.lineHome)} />
                <Stat id="total" label="Total" value={g.total ?? "—"} />
                <Stat id="moneyline" label={`${g.away} ML`} value={g.mlAway || "—"} />
                <Stat id="moneyline" label={`${g.home} ML`} value={g.mlHome || "—"} />
              </div>
              <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                {minFair !== null ? (
                  <Stat id="implied-prob" label="Vikings, de-vigged" value={pct(minFair * 100)} detail="Minnesota’s share of the two moneylines after the vig is removed." />
                ) : (
                  <span className="text-muted">No moneyline on this game yet, so there is no de-vigged price.</span>
                )}
                {minNow !== null && minOpen !== null ? (
                  <span className="inline-flex items-center gap-1">
                    <Move now={minNow} prev={minOpen} />
                    <span className="text-xs text-muted">vs open</span>
                  </span>
                ) : null}
                {minFair !== null ? <span className="text-muted">Fair American {probToAmerican(minFair)}</span> : null}
              </p>
            </article>
          );
        })}
      </section>

      <section className="glass p-5">
        <h2 className="display text-2xl">Model futures</h2>
        <p className="mt-1 text-sm text-muted">Fair prices from the 200,000-sim run. A minus price means you would lay odds. These are not posted anywhere.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {futures.map((f) => (
            <div key={f.label} className="rounded-2xl border border-white/10 p-3">
              <Stat id="model-prob" label={f.label} value={pct(f.p * 100, f.p < 0.02 ? 2 : 1)} source="Skol Ledger model, not a sportsbook" />
              <p className="mt-1 text-xs text-muted">Fair {probToAmerican(f.p) || "—"}</p>
            </div>
          ))}
        </div>
      </section>

      {fpi ? (
        <section className="glass p-5">
          <h2 className="display text-2xl">ESPN FPI, same questions</h2>
          <p className="mt-1 text-sm text-muted">A different model. Updated {fpi.updated || "in the FPI feed"}.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat id="fpi" label="FPI" value={fpi.fpi?.toFixed(1) ?? "—"} source={`Rank ${fpi.fpiRank ?? "—"}`} />
            <Stat id="fpi-prob" label="Win division" value={fpi.pWinDiv === null ? "—" : pct(fpi.pWinDiv)} />
            <Stat id="fpi-prob" label="Make playoffs" value={fpi.pPlayoffs === null ? "—" : pct(fpi.pPlayoffs)} />
            <Stat id="fpi-prob" label="Make CCG" value={fpi.pMakeCcg === null ? "—" : pct(fpi.pMakeCcg)} />
            <Stat id="fpi-prob" label="Win Super Bowl" value={fpi.pWinTitle === null ? "—" : pct(fpi.pWinTitle)} />
            <Stat id="fpi" label="Offense component" value={fpi.epaOffense?.toFixed(1) ?? "—"} detail="ESPN’s offensive points contribution, not per-play EPA." />
            <Stat id="fpi" label="Defense component" value={fpi.epaDefense?.toFixed(1) ?? "—"} detail="ESPN’s defensive points contribution." />
            <Stat id="fpi" label="Special teams" value={fpi.epaST?.toFixed(1) ?? "—"} detail="ESPN’s special-teams points contribution." />
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="display text-2xl">Polymarket, still open</h2>
        {live.length === 0 ? <p className="text-sm text-muted">No open Vikings markets came back from the Gamma search.</p> : null}
        {live.map((m) => {
          const yes = m.prices?.[0] ?? null;
          const hist = (m.history || []).map((p) => p.p);
          const prev = hist.length > 2 ? hist[hist.length - 2] : null;
          return (
            <article key={m.question} className="glass flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <a href={m.url || "https://polymarket.com"} className="text-lg hover:text-gold" target="_blank" rel="noreferrer">
                  {m.question}
                </a>
                <p className="mt-1 flex items-center gap-2 text-sm">
                  <Stat id="polymarket" value={yes === null ? "—" : pct(yes * 100)} label="Yes" />
                  <Move now={yes} prev={prev} />
                </p>
              </div>
              <Spark values={hist} />
            </article>
          );
        })}
      </section>
    </div>
  );
}

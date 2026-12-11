"use client";

import { Stat } from "@/components/Stat";
import type { SimResult, SimState } from "@/lib/sim/engine";
import { indoor, meta } from "@/lib/teams";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type Props = {
  state: SimState;
  baseline: { make: number; div: number; host: number; nfc: number; sb: number };
  dates: { wc: string; div: string; ccg: string; sb: string; note: string };
  initialLocks: string;
  initialSeed: number | null;
};

export function Machine({ state, baseline, dates, initialLocks, initialSeed }: Props) {
  const router = useRouter();
  const [locks, setLocks] = useState(initialLocks.padEnd(state.remaining.length, ".").slice(0, state.remaining.length));
  const [force, setForce] = useState<number | null>(initialSeed);
  const [scope, setScope] = useState<"nfc" | "all">("nfc");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<SimResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weather, setWeather] = useState<Record<string, string>>({});

  const nfc = useMemo(() => {
    const set = new Set<string>();
    state.teams.forEach((t, i) => {
      if (state.conf[i] === "NFC") set.add(t);
    });
    return set;
  }, [state]);

  function writeUrl(nextLocks: string, nextForce: number | null) {
    const params = new URLSearchParams();
    if (/[HA]/.test(nextLocks)) params.set("g", nextLocks);
    if (nextForce !== null) params.set("seed", String(nextForce));
    const q = params.toString();
    router.replace(q ? `/what-if?${q}` : "/what-if", { scroll: false });
  }

  function toggle(index: number, side: "H" | "A") {
    const chars = locks.split("");
    chars[index] = chars[index] === side ? "." : side;
    const next = chars.join("");
    setLocks(next);
    writeUrl(next, force);
  }

  function run() {
    setRunning(true);
    setError(null);
    setProgress(0);
    const payload = { state, n: 20000, seed: 2026, locks, forceSeed: force };
    let worker: Worker | null = null;
    try {
      worker = new Worker("/sim.worker.js");
    } catch {
      worker = null;
    }
    if (!worker) {
      import("@/lib/sim/engine").then(({ runScenario }) => {
        const out = runScenario(payload, (done, total) => setProgress(done / total));
        setResult(out);
        setRunning(false);
      });
      return;
    }
    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (msg.type === "progress") setProgress(msg.done / msg.total);
      if (msg.type === "result") {
        setResult(msg.result);
        setRunning(false);
        worker?.terminate();
      }
      if (msg.type === "error") {
        setError(msg.message);
        setRunning(false);
        worker?.terminate();
      }
    };
    worker.onerror = () => {
      setError("The worker failed to start. Reloading the page usually fixes it.");
      setRunning(false);
    };
    worker.postMessage(payload);
  }

  useEffect(() => {
    run();
    // The first paint should already be a real 20,000-sim answer for the shared URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!result) return;
    const rounds = [
      { key: "wc", date: dates.wc, rows: result.opponents.wc },
      { key: "div", date: dates.div, rows: result.opponents.div },
      { key: "ccg", date: dates.ccg, rows: result.opponents.ccg },
    ];
    let cancel = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const round of rounds) {
        const top = round.rows[0];
        if (!top) continue;
        const hostShare = top.pHost;
        const host = hostShare >= 50 ? "MIN" : top.team;
        if (indoor(host)) {
          const m = meta(host);
          next[round.key] = `Indoor · ${m?.stadium || host} · ${m?.roof}`;
          continue;
        }
        try {
          const res = await fetch(`/api/weather?team=${host}&date=${round.date}`);
          const body = await res.json();
          if (body.indoor) next[round.key] = `Indoor · ${body.venue}`;
          else if (body.tempMaxF != null) {
            next[round.key] = `${body.venue}: ${body.method === "forecast" ? "forecast" : "climate normal"} high ${body.tempMaxF}°F, wind ${body.windMph ?? "—"} mph${body.note ? `. ${body.note}` : ""}`;
          } else next[round.key] = body.note || "No weather returned.";
        } catch {
          next[round.key] = "Weather request failed.";
        }
      }
      if (!cancel) setWeather(next);
    })();
    return () => {
      cancel = true;
    };
  }, [result, dates]);

  const groups = new Map<number, typeof state.remaining>();
  state.remaining.forEach((g, index) => {
    if (scope === "nfc" && !nfc.has(g.home) && !nfc.has(g.away)) return;
    const list = groups.get(g.week) || [];
    list.push({ ...g, index } as (typeof state.remaining)[number] & { index: number });
    groups.set(g.week, list);
  });

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-gold">What If Machine</p>
        <h1 className="display text-4xl md:text-5xl">Lock a result. Rerun January.</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Twenty thousand seasons in the browser, same draws as the published model. Tap a team to force the win. Tap again to let the model decide.
          The address bar keeps the scenario.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`rounded-full px-3 py-1.5 text-sm ${scope === "nfc" ? "bg-gold text-pitch" : "border border-white/15"}`} onClick={() => setScope("nfc")}>
          NFC games
        </button>
        <button type="button" className={`rounded-full px-3 py-1.5 text-sm ${scope === "all" ? "bg-gold text-pitch" : "border border-white/15"}`} onClick={() => setScope("all")}>
          All remaining
        </button>
        <label className="ml-auto flex items-center gap-2 text-sm">
          Force Minnesota’s seed
          <select
            className="rounded-full border border-white/15 bg-black/30 px-3 py-1.5"
            value={force === null ? "" : String(force)}
            onChange={(e) => {
              const v = e.target.value === "" ? null : Number(e.target.value);
              setForce(v);
              writeUrl(locks, v);
            }}
          >
            <option value="">Let the season decide</option>
            <option value="0">Miss the playoffs</option>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                No. {n}
                {n === 1 ? " · bye" : ""}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={run} disabled={running} className="rounded-full bg-white/10 px-4 py-1.5 text-sm text-gold disabled:opacity-50">
          {running ? `Running ${Math.round(progress * 100)}%` : "Run 20,000"}
        </button>
        <button
          type="button"
          className="rounded-full border border-white/15 px-3 py-1.5 text-sm"
          onClick={() => {
            const url = window.location.href;
            navigator.clipboard?.writeText(url);
          }}
        >
          Copy link
        </button>
      </div>
      {force !== null ? (
        <p className="text-sm text-muted">
          Seed lock swaps Minnesota with whoever the season gave that seed. It is a bracket override, not a claim that the wins produced it.
        </p>
      ) : null}

      <div className="space-y-4">
        {[...groups.entries()].sort((a, b) => a[0] - b[0]).map(([week, list]) => (
          <section key={week} className="glass p-4">
            <h2 className="text-xs uppercase tracking-[0.16em] text-muted">Week {week}</h2>
            <ul className="mt-2 divide-y divide-white/8">
              {list.map((g) => {
                const index = (g as unknown as { index: number }).index;
                const lock = locks[index];
                const awayP = Math.round((1 - g.pHome) * 100);
                const homeP = Math.round(g.pHome * 100);
                return (
                  <li key={`${g.away}-${g.home}`} className="flex flex-wrap items-center gap-2 py-2">
                    <button type="button" onClick={() => toggle(index, "A")} className={`rounded-full px-3 py-1 text-sm ${lock === "A" ? "bg-gold text-pitch" : "bg-white/8"}`}>
                      {g.away} {lock === "A" ? "wins" : `${awayP}%`}
                    </button>
                    <span className="text-xs text-muted">at</span>
                    <button type="button" onClick={() => toggle(index, "H")} className={`rounded-full px-3 py-1 text-sm ${lock === "H" ? "bg-gold text-pitch" : "bg-white/8"}`}>
                      {g.home} {lock === "H" ? "wins" : `${homeP}%`}
                    </button>
                    <span className="text-[0.68rem] uppercase tracking-wide text-muted">{g.src}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {error ? <p className="text-bad">{error}</p> : null}

      {result ? (
        <section className="glass p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="display text-3xl">This scenario</h2>
            <p className="text-xs text-muted">
              {result.n.toLocaleString()} sims · {(result.elapsedMs / 1000).toFixed(1)}s
              {/[HA]/.test(locks) || force !== null ? "" : " · no locks, so this should sit near the published run"}
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Tile id="model-prob" label="Make playoffs" value={result.makePlayoffs} base={baseline.make} />
            <Tile id="model-prob" label="Win division" value={result.winDivision} base={baseline.div} />
            <Tile id="model-prob" label="Play wild card" value={result.playWildCard} />
            <Tile id="model-prob" label="Host wild card" value={result.host.wc} />
            <Tile id="model-prob" label="Host divisional" value={result.host.div} />
            <Tile id="model-prob" label="Host NFCCG" value={result.host.ccg} />
            <Tile id="model-prob" label="Reach divisional" value={result.reach.div} />
            <Tile id="model-prob" label="Reach NFCCG" value={result.reach.ccg} />
            <Tile id="model-prob" label="Win NFC" value={result.winConf} base={baseline.nfc} />
            <Tile id="model-prob" label="Win Super Bowl" value={result.winSb} base={baseline.sb} />
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-sm uppercase tracking-[0.14em] text-muted">Seed</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {result.seedDist.map((s) => (
                  <li key={s.seed} className="flex justify-between gap-3">
                    <span>{s.seed === "miss" ? "Miss" : `No. ${s.seed}`}</span>
                    <Stat id="model-prob" value={`${s.p.toFixed(1)}%`} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3 text-sm">
              <Opp title="Wild card" rows={result.opponents.wc} note={weather.wc} />
              <Opp title="Divisional" rows={result.opponents.div} note={weather.div} />
              <Opp title="NFC Championship" rows={result.opponents.ccg} note={weather.ccg} />
              <Opp title="Super Bowl" rows={result.sbOpponents} note="Neutral site. The Super Bowl stadium is not in the fetched feeds, so there is no forecast." />
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">{dates.note}</p>
        </section>
      ) : (
        <p className="text-sm text-muted">{running ? "Simulating…" : "Press run."}</p>
      )}

      <details className="glass p-4 text-sm text-muted">
        <summary className="cursor-pointer text-ink">How this machine matches the published run</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Win probabilities are the Dec 8 numbers: de-vigged moneyline, else the spread through a 13.2-point normal, else the rating.</li>
          <li>Home field in the playoffs is 1.5 points. The Super Bowl is neutral.</li>
          <li>The strength-of-schedule tiebreaker is the original script’s inverted one. It is documented on the tiebreaker explainer.</li>
          <li>A forced seed swaps Minnesota with the club that earned it. Wins do not change to justify the seed.</li>
        </ul>
      </details>
    </div>
  );
}

function Tile({ id, label, value, base }: { id: string; label: string; value: number; base?: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <Stat id={id} label={label} value={`${value.toFixed(1)}%`} detail={`${label} in this 20,000-sim scenario.`} source="In-browser port of the Dec 8 model" />
      {base !== undefined ? <p className="mt-1 text-xs text-muted">Published run {base.toFixed(1)}%</p> : null}
    </div>
  );
}

function Opp({ title, rows, note }: { title: string; rows: SimResult["opponents"]["wc"]; note?: string }) {
  return (
    <div>
      <h3 className="text-sm uppercase tracking-[0.14em] text-muted">{title}</h3>
      {rows.length === 0 ? <p>Minnesota does not play this round in these sims.</p> : null}
      <ul>
        {rows.map((r) => (
          <li key={r.team}>
            {r.team} <Stat id="model-prob" inline value={`${r.p.toFixed(1)}%`} /> of seasons
            {title !== "Super Bowl" ? <span> · hosts {r.pHost.toFixed(0)}% of those</span> : null}
          </li>
        ))}
      </ul>
      {note ? <p className="text-xs text-gold">{note}</p> : null}
    </div>
  );
}

/**
 * In-browser port of sim/vikings_sim.py.
 * Win probabilities for remaining games come from the published run.
 * Tiebreakers follow that script, including its inverted strength-of-schedule
 * sign (see limitations on the scenario page). Deep NFL tiebreakers past net
 * points are a coin flip, as in the original.
 */

export type RemainingGame = {
  week: number;
  home: string;
  away: string;
  hi: number;
  ai: number;
  pHome: number;
  src: string;
  lineHome?: number | null;
  date?: string | null;
  venue?: string | null;
  indoor?: boolean | null;
};

export type SimState = {
  teams: string[];
  conf: string[];
  div: string[];
  ratings: number[];
  w0: number[];
  p0: number[];
  g: number[];
  remaining: RemainingGame[];
  params: { sigma: number; hfa: number };
  focus: string;
};

export type SimRequest = {
  state: SimState;
  n?: number;
  seed?: number;
  /** One char per remaining game: H home win, A away win, . simulate. */
  locks?: string;
  /** 1–7 locks that seed, 0 locks a miss, null lets the season decide. */
  forceSeed?: number | null;
};

export type OpponentRow = { team: string; p: number; pHost: number; n: number };

export type SimResult = {
  n: number;
  elapsedMs: number;
  forcedSeed: number | null;
  locks: string;
  focus: string;
  makePlayoffs: number;
  winDivision: number;
  playWildCard: number;
  host: { wc: number; div: number; ccg: number };
  reach: { div: number; ccg: number; sb: number };
  winConf: number;
  winSb: number;
  seedDist: { seed: string; p: number }[];
  opponents: { wc: OpponentRow[]; div: OpponentRow[]; ccg: OpponentRow[] };
  sbOpponents: OpponentRow[];
};

const NT = 32;

function erf(x: number) {
  const sign = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-a * a);
  return sign * y;
}

function cdf(z: number) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

/** Acklam's rational approximation, sufficient for win-probability inversion. */
function invNorm(p: number) {
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425;
  const phigh = 1 - plow;
  let q: number;
  if (p < plow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > phigh) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng: () => number) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}

type Ctx = {
  NT: number;
  W: Float64Array;
  G: Float64Array;
  net: Float64Array;
  pct: Float64Array;
  SOV: Float64Array;
  SOS: Float64Array;
  confrec: Float64Array;
  divrec: Float64Array;
  rng: () => number;
};

function pickBest(group: number[], kind: "div" | "conf", ctx: Ctx): number {
  let g = group.slice();
  const NT = ctx.NT;
  while (g.length > 1) {
    let reduced = false;
    const crits = kind === "div" ? ["h2h", "div", "common", "conf", "sov", "sos", "net"] : ["h2h", "conf", "common", "sov", "sos", "net"];
    for (const c of crits) {
      const vals = new Map<number, number>();
      if (c === "h2h") {
        const gm = new Map<number, number>();
        for (const t of g) {
          let n = 0;
          for (const u of g) if (u !== t) n += ctx.G[t * NT + u];
          gm.set(t, n);
        }
        let minGm = Infinity;
        const uniq = new Set<number>();
        for (const n of gm.values()) {
          if (n < minGm) minGm = n;
          uniq.add(n);
        }
        if (minGm === 0) continue;
        if (uniq.size === 1) {
          for (const t of g) {
            let w = 0;
            for (const u of g) if (u !== t) w += ctx.W[t * NT + u];
            vals.set(t, w / (gm.get(t) || 1));
          }
        } else {
          const sw = g.filter((t) => g.every((u) => u === t || ctx.W[t * NT + u] > 0));
          if (!sw.length) continue;
          const set = new Set(sw);
          for (const t of g) vals.set(t, set.has(t) ? 1 : 0);
        }
      } else if (c === "div") {
        for (const t of g) vals.set(t, ctx.divrec[t]);
      } else if (c === "common") {
        const com: number[] = [];
        for (let j = 0; j < NT; j++) {
          if (g.every((t) => ctx.G[t * NT + j] > 0)) com.push(j);
        }
        if (!com.length) continue;
        let minCnt = Infinity;
        const cnt = new Map<number, number>();
        for (const t of g) {
          let n = 0;
          for (const j of com) n += ctx.G[t * NT + j];
          cnt.set(t, n);
          if (n < minCnt) minCnt = n;
        }
        if (minCnt < 4) continue;
        for (const t of g) {
          let w = 0;
          for (const j of com) w += ctx.W[t * NT + j];
          vals.set(t, w / (cnt.get(t) || 1));
        }
      } else if (c === "conf") {
        for (const t of g) vals.set(t, ctx.confrec[t]);
      } else if (c === "sov") {
        for (const t of g) vals.set(t, ctx.SOV[t]);
      } else if (c === "sos") {
        // Original model: lower opponent win% ranks higher. See file header.
        for (const t of g) vals.set(t, -ctx.SOS[t]);
      } else if (c === "net") {
        for (const t of g) vals.set(t, ctx.net[t]);
      }
      if (!vals.size) continue;
      let mx = -Infinity;
      for (const v of vals.values()) if (v > mx) mx = v;
      const sub = g.filter((t) => Math.abs((vals.get(t) ?? -Infinity) - mx) < 1e-9);
      if (sub.length < g.length) {
        g = sub;
        reduced = true;
        break;
      }
    }
    if (!reduced) g = [g[Math.floor(ctx.rng() * g.length)]];
  }
  return g[0];
}

function seedConference(indices: number[], divNames: string[], members: Map<string, number[]>, ctx: Ctx) {
  const seeds = new Int8Array(ctx.NT);
  const divorder = new Map<string, number[]>();
  for (const dn of divNames) {
    let rest = (members.get(dn) || []).slice();
    const order: number[] = [];
    while (rest.length) {
      let top = -Infinity;
      for (const t of rest) if (ctx.pct[t] > top) top = ctx.pct[t];
      const grp = rest.filter((t) => Math.abs(ctx.pct[t] - top) < 1e-9);
      const b = grp.length > 1 ? pickBest(grp, "div", ctx) : grp[0];
      order.push(b);
      rest = rest.filter((t) => t !== b);
    }
    divorder.set(dn, order);
  }
  let rest = divNames.map((dn) => divorder.get(dn)![0]);
  const ordw: number[] = [];
  while (rest.length) {
    let top = -Infinity;
    for (const t of rest) if (ctx.pct[t] > top) top = ctx.pct[t];
    const grp = rest.filter((t) => Math.abs(ctx.pct[t] - top) < 1e-9);
    const b = grp.length > 1 ? pickBest(grp, "conf", ctx) : grp[0];
    ordw.push(b);
    rest = rest.filter((t) => t !== b);
  }
  ordw.forEach((t, i) => {
    seeds[t] = i + 1;
  });
  const winners = new Set(ordw);
  let pool = indices.filter((t) => !winners.has(t));
  const divof = new Map<number, string>();
  for (const dn of divNames) for (const t of members.get(dn) || []) divof.set(t, dn);
  for (const s of [5, 6, 7]) {
    let top = -Infinity;
    for (const t of pool) if (ctx.pct[t] > top) top = ctx.pct[t];
    let grp = pool.filter((t) => Math.abs(ctx.pct[t] - top) < 1e-9);
    if (grp.length > 1) {
      const best = new Map<string, number>();
      for (const t of grp) {
        const d = divof.get(t)!;
        const cur = best.get(d);
        if (cur === undefined || divorder.get(d)!.indexOf(t) < divorder.get(d)!.indexOf(cur)) best.set(d, t);
      }
      grp = [...best.values()];
    }
    const b = grp.length > 1 ? pickBest(grp, "conf", ctx) : grp[0];
    seeds[b] = s;
    pool = pool.filter((t) => t !== b);
  }
  return seeds;
}

function playoffs(seeds: Int8Array, pw: Float64Array, rng: () => number, focus: number) {
  const by = new Int16Array(8);
  by.fill(-1);
  for (let t = 0; t < seeds.length; t++) if (seeds[t] > 0) by[seeds[t]] = t;
  const stage = new Int8Array(seeds.length);
  for (let t = 0; t < seeds.length; t++) if (seeds[t] > 0) stage[t] = 1;
  const opp = [-1, -1, -1];
  const hosted = [false, false, false];
  const played = [false, false, false];
  const game = (r: number, hm: number, aw: number) => {
    if (hm < 0 || aw < 0) return hm;
    if (hm === focus || aw === focus) {
      opp[r] = hm === focus ? aw : hm;
      hosted[r] = hm === focus;
      played[r] = true;
    }
    return rng() < pw[hm * NT + aw] ? hm : aw;
  };
  const wc = [game(0, by[2], by[7]), game(0, by[3], by[6]), game(0, by[4], by[5])];
  const surv = [by[1], ...wc].filter((t) => t >= 0);
  for (const t of surv) stage[t] = Math.max(stage[t], 2);
  surv.sort((a, b) => seeds[a] - seeds[b]);
  const dv = surv.length >= 4 ? [game(1, surv[0], surv[3]), game(1, surv[1], surv[2])] : surv.slice(0, 2);
  for (const t of dv) if (t >= 0) stage[t] = Math.max(stage[t], 3);
  const pair = dv.filter((t) => t >= 0).sort((a, b) => seeds[a] - seeds[b]);
  const champ = pair.length >= 2 ? game(2, pair[0], pair[1]) : pair[0] ?? -1;
  if (champ >= 0) stage[champ] = 4;
  return { stage, champ, opp, hosted, played };
}

function applyForce(seeds: Int8Array, focus: number, force: number | null, conf: string[], pct: Float64Array) {
  if (force === null || force === undefined) return;
  const mine = conf[focus];
  const same: number[] = [];
  for (let t = 0; t < seeds.length; t++) if (conf[t] === mine) same.push(t);
  if (force === 0) {
    const cur = seeds[focus];
    if (!cur) return;
    let best = -1;
    let bestP = -1;
    for (const t of same) {
      if (t !== focus && seeds[t] === 0 && pct[t] > bestP) {
        best = t;
        bestP = pct[t];
      }
    }
    seeds[focus] = 0;
    if (best >= 0) seeds[best] = cur;
    return;
  }
  let holder = -1;
  for (const t of same) if (seeds[t] === force) holder = t;
  const cur = seeds[focus];
  seeds[focus] = force;
  if (holder >= 0 && holder !== focus) seeds[holder] = cur;
}

function pct(count: number, n: number) {
  return Math.round((1000 * count) / n) / 10;
}

function topOpponents(map: Map<number, { n: number; host: number }>, teams: string[], nSims: number, limit = 4): OpponentRow[] {
  return [...map.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, limit)
    .map(([idx, v]) => ({
      team: teams[idx],
      n: v.n,
      p: pct(v.n, nSims),
      pHost: v.n ? Math.round((1000 * v.host) / v.n) / 10 : 0,
    }));
}

export function runScenario(req: SimRequest, onProgress?: (done: number, total: number) => void): SimResult {
  const state = req.state;
  const n = req.n ?? 20000;
  const sigma = state.params.sigma || 13.2;
  const hfa = state.params.hfa || 1.5;
  const teams = state.teams;
  const focus = teams.indexOf(state.focus || "MIN");
  const rng = mulberry32(req.seed ?? 2026);
  const locks = (req.locks || "").padEnd(state.remaining.length, ".");
  const G = Float64Array.from(state.g);
  const w0 = Float64Array.from(state.w0);
  const p0 = Float64Array.from(state.p0);
  const gamesN = new Float64Array(NT);
  for (let i = 0; i < NT; i++) {
    let s = 0;
    for (let j = 0; j < NT; j++) s += G[i * NT + j];
    gamesN[i] = s || 1;
  }
  const mus = state.remaining.map((g) => {
    const p = Math.min(1 - 1e-4, Math.max(1e-4, g.pHome));
    return sigma * invNorm(p);
  });
  const pw = new Float64Array(NT * NT);
  const neutral = new Float64Array(NT * NT);
  for (let i = 0; i < NT; i++) {
    for (let j = 0; j < NT; j++) {
      if (i === j) continue;
      const diff = (state.ratings[i] ?? 0) - (state.ratings[j] ?? 0);
      neutral[i * NT + j] = cdf(diff / sigma);
      if (state.conf[i] === state.conf[j]) pw[i * NT + j] = cdf((diff + hfa) / sigma);
    }
  }
  const confTeams = new Map<string, number[]>();
  const divMembers = new Map<string, Map<string, number[]>>();
  const divNames = new Map<string, string[]>();
  for (let i = 0; i < NT; i++) {
    const c = state.conf[i];
    const d = state.div[i];
    if (!confTeams.has(c)) confTeams.set(c, []);
    confTeams.get(c)!.push(i);
    if (!divMembers.has(c)) divMembers.set(c, new Map());
    const dm = divMembers.get(c)!;
    if (!dm.has(d)) dm.set(d, []);
    dm.get(d)!.push(i);
  }
  for (const [c, dm] of divMembers) divNames.set(c, [...dm.keys()].sort());

  const seedCounts = new Int32Array(8);
  let make = 0;
  let divW = 0;
  let playWc = 0;
  let reachDiv = 0;
  let reachCcg = 0;
  let reachSb = 0;
  let winSb = 0;
  const host = [0, 0, 0];
  const oppMaps = [new Map<number, { n: number; host: number }>(), new Map(), new Map()];
  const sbMap = new Map<number, { n: number; host: number }>();

  const bump = (map: Map<number, { n: number; host: number }>, team: number, hosted: boolean) => {
    if (team < 0) return;
    const cur = map.get(team) || { n: 0, host: 0 };
    cur.n += 1;
    if (hosted) cur.host += 1;
    map.set(team, cur);
  };

  const started = Date.now();
  for (let s = 0; s < n; s++) {
    const W = new Float64Array(w0);
    const P = new Float64Array(p0);
    for (let k = 0; k < state.remaining.length; k++) {
      const g = state.remaining[k];
      const lock = locks[k];
      let margin: number;
      let homeWins: boolean;
      if (lock === "H" || lock === "A") {
        homeWins = lock === "H";
        let z = 0;
        for (let t = 0; t < 8; t++) {
          z = mus[k] + sigma * randn(rng);
          if (homeWins ? z > 0 : z < 0) break;
        }
        if (homeWins && z <= 0) z = Math.abs(z) + 0.5;
        if (!homeWins && z >= 0) z = -Math.abs(z) - 0.5;
        margin = z;
      } else {
        margin = mus[k] + sigma * randn(rng);
        homeWins = margin > 0;
      }
      const h = g.hi;
      const a = g.ai;
      if (homeWins) W[h * NT + a] += 1;
      else W[a * NT + h] += 1;
      P[h * NT + a] += margin;
      P[a * NT + h] -= margin;
    }
    const pctA = new Float64Array(NT);
    const net = new Float64Array(NT);
    const wins = new Float64Array(NT);
    const SOV = new Float64Array(NT);
    const SOS = new Float64Array(NT);
    const confrec = new Float64Array(NT);
    const divrec = new Float64Array(NT);
    for (let i = 0; i < NT; i++) {
      let w = 0;
      let pts = 0;
      for (let j = 0; j < NT; j++) {
        w += W[i * NT + j];
        pts += P[i * NT + j];
      }
      wins[i] = w;
      net[i] = pts;
      pctA[i] = w / gamesN[i];
    }
    for (let i = 0; i < NT; i++) {
      let sov = 0;
      let sos = 0;
      let cw = 0;
      let cg = 0;
      let dw = 0;
      let dg = 0;
      for (let j = 0; j < NT; j++) {
        sov += W[i * NT + j] * pctA[j];
        sos += G[i * NT + j] * pctA[j];
        if (state.conf[i] === state.conf[j]) {
          cw += W[i * NT + j];
          cg += G[i * NT + j];
        }
        if (state.div[i] === state.div[j]) {
          dw += W[i * NT + j];
          dg += G[i * NT + j];
        }
      }
      SOV[i] = sov / (wins[i] || 1);
      SOS[i] = sos / gamesN[i];
      confrec[i] = cg ? cw / cg : 0;
      divrec[i] = dg ? dw / dg : 0;
    }
    const ctx: Ctx = { NT, W, G, net, pct: pctA, SOV, SOS, confrec, divrec, rng };
    const confSeeds = new Map<string, Int8Array>();
    const champs: number[] = [];
    for (const [c, indices] of confTeams) {
      const seeded = seedConference(indices, divNames.get(c) || [], divMembers.get(c) || new Map(), ctx);
      if (c === state.conf[focus] && req.forceSeed !== null && req.forceSeed !== undefined) {
        applyForce(seeded, focus, req.forceSeed, state.conf, pctA);
      }
      confSeeds.set(c, seeded);
      const bracket = playoffs(seeded, pw, rng, focus);
      if (bracket.champ >= 0) champs.push(bracket.champ);
      if (c === state.conf[focus]) {
        const sd = seeded[focus];
        seedCounts[sd] += 1;
        if (sd > 0) make += 1;
        if (sd >= 1 && sd <= 4) divW += 1;
        if (bracket.played[0]) playWc += 1;
        if (bracket.stage[focus] >= 2) reachDiv += 1;
        if (bracket.stage[focus] >= 3) reachCcg += 1;
        if (bracket.stage[focus] >= 4) reachSb += 1;
        for (let r = 0; r < 3; r++) {
          if (bracket.hosted[r]) host[r] += 1;
          if (bracket.played[r]) bump(oppMaps[r], bracket.opp[r], bracket.hosted[r]);
        }
      }
    }
    if (champs.length === 2) {
      const a = champs[0];
      const b = champs[1];
      const nfc = state.conf[a] === "NFC" ? a : b;
      const afc = nfc === a ? b : a;
      const nfcWins = rng() < neutral[nfc * NT + afc];
      const winner = nfcWins ? nfc : afc;
      if (winner === focus) winSb += 1;
      if (a === focus || b === focus) bump(sbMap, a === focus ? b : a, false);
    }
    if (onProgress && (s + 1) % 2000 === 0) onProgress(s + 1, n);
  }
  if (onProgress) onProgress(n, n);

  const seedDist = ["1", "2", "3", "4", "5", "6", "7", "miss"].map((label) => ({
    seed: label === "miss" ? "miss" : label,
    p: pct(seedCounts[label === "miss" ? 0 : Number(label)], n),
  }));

  return {
    n,
    elapsedMs: Date.now() - started,
    forcedSeed: req.forceSeed ?? null,
    locks,
    focus: state.focus,
    makePlayoffs: pct(make, n),
    winDivision: pct(divW, n),
    playWildCard: pct(playWc, n),
    host: { wc: pct(host[0], n), div: pct(host[1], n), ccg: pct(host[2], n) },
    reach: { div: pct(reachDiv, n), ccg: pct(reachCcg, n), sb: pct(reachSb, n) },
    winConf: pct(reachSb, n),
    winSb: pct(winSb, n),
    seedDist,
    opponents: {
      wc: topOpponents(oppMaps[0], teams, n),
      div: topOpponents(oppMaps[1], teams, n),
      ccg: topOpponents(oppMaps[2], teams, n),
    },
    sbOpponents: topOpponents(sbMap, teams, n),
  };
}

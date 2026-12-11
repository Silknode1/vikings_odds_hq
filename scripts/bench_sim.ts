import { readFileSync } from "fs";
import { runScenario } from "../lib/sim/engine";

const state = JSON.parse(readFileSync("data/fixtures/sim_state.json", "utf8"));
const n = Number(process.argv[2] || 2000);
const t0 = Date.now();
const result = runScenario({ state, n, seed: 2026, locks: "", forceSeed: null }, (d, t) => {
  if (d === t || d % 2000 === 0) console.log("progress", d, "/", t);
});
console.log(JSON.stringify({ elapsed: result.elapsedMs, wall: Date.now() - t0, make: result.makePlayoffs, div: result.winDivision, sb: result.winSb, nfc: result.winConf, seed: result.seedDist, host: result.host, opp: result.opponents.wc.slice(0, 3) }, null, 2));

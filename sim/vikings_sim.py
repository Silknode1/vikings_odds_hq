#!/usr/bin/env python3
"""
Vikings home-playoff-game Monte Carlo (NFC).  See README.md.

  python3 vikings_sim.py --refresh            # re-fetch ESPN data, then simulate
  python3 vikings_sim.py                      # re-use cached data/ files
  python3 vikings_sim.py --refresh -n 100000 --seed 7

Data (all public ESPN endpoints):
  scoreboard (results, schedule, DraftKings lines)  site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard
  standings (division/conference membership, checks) site.api.espn.com/apis/v2/sports/football/nfl/standings
  FPI power index (rating prior)                     sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/YYYY/powerindex
Optional manual overrides: data/manual_lines.json (see README).
"""
import argparse, json, os, sys, time, math, datetime, urllib.request, collections
import numpy as np
from statistics import NormalDist

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
ND = NormalDist()
SEASON = 2026
SIGMA = 13.2        # std dev of NFL game margin around its expectation (pts)
HFA = 1.5           # home-field advantage (pts)
SIGMA_MKT = 2.5     # how much a single posted spread may differ from the rating difference (pts)
TAU_FPI = 3.5       # prior uncertainty of FPI rating (pts)
TEAM = "MIN"

def fetch(url, path):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
    open(path, "wb").write(b)

def refresh():
    os.makedirs(DATA, exist_ok=True)
    fetch(f"https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season={SEASON}&level=3", f"{DATA}/standings.json")
    for w in range(1, 19):
        fetch(f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week={w}&dates={SEASON}", f"{DATA}/sb_{w}.json")
    fetch(f"https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/{SEASON}/powerindex?limit=40", f"{DATA}/fpi.json")

# ------------------------------------------------------------------ load
def ml_to_prob(s):
    s = str(s).replace("EVEN", "+100")
    v = float(s)
    return 100 / (v + 100) if v > 0 else -v / (-v + 100)

def load():
    st = json.load(open(f"{DATA}/standings.json"))
    teams, conf, div, espn = [], {}, {}, {}
    for ci, c in enumerate(st["children"]):
        for d in c["children"]:
            for e in d["standings"]["entries"]:
                a = e["team"]["abbreviation"]
                teams.append(a); conf[a] = ci; div[a] = d["name"]
                espn[a] = {s["name"]: s.get("displayValue") for s in e["stats"]}
    teams.sort(); ix = {t: i for i, t in enumerate(teams)}
    games, tid = [], {}
    for w in range(1, 19):
        d = json.load(open(f"{DATA}/sb_{w}.json"))
        for ev in d["events"]:
            c = ev["competitions"][0]
            h = [x for x in c["competitors"] if x["homeAway"] == "home"][0]
            a = [x for x in c["competitors"] if x["homeAway"] == "away"][0]
            tid[h["team"]["id"]] = h["team"]["abbreviation"]; tid[a["team"]["id"]] = a["team"]["abbreviation"]
            g = dict(week=w, home=h["team"]["abbreviation"], away=a["team"]["abbreviation"],
                     final=c["status"]["type"]["completed"], date=ev["date"], line=None, p_ml=None)
            if g["final"]:
                g["hs"], g["as"] = int(float(h["score"])), int(float(a["score"]))
            else:
                o = (c.get("odds") or [None])[0]
                if o:
                    try:
                        det = (o.get("details") or "EVEN").split()
                        if det[0].upper() == "EVEN" or len(det) < 2: g["line"] = 0.0
                        else:                                   # e.g. "MIN -4.5": favourite abbr + points
                            assert det[0] in (g["home"], g["away"]), det
                            pts = abs(float(det[1]))
                            g["line"] = -pts if det[0] == g["home"] else pts   # home line (negative = home favoured)
                        g["book"] = o["provider"]["displayName"]
                        ml = o.get("moneyline", {})
                        ph = ml_to_prob(ml["home"]["close"]["odds"]); pa = ml_to_prob(ml["away"]["close"]["odds"])
                        g["p_ml"] = ph / (ph + pa)                # de-vigged
                        g["ml"] = (ml["home"]["close"]["odds"], ml["away"]["close"]["odds"])
                    except Exception:
                        pass
            games.append(g)
    # manual overrides
    mp = f"{DATA}/manual_lines.json"
    if os.path.exists(mp):
        for m in json.load(open(mp)):
            for g in games:
                if not g["final"] and g["home"] == m["home"] and g["away"] == m["away"]:
                    if "spread" in m: g["line"] = float(m["spread"]); g["book"] = "manual"
                    if "ml_home" in m and "ml_away" in m:
                        ph, pa = ml_to_prob(m["ml_home"]), ml_to_prob(m["ml_away"]); g["p_ml"] = ph / (ph + pa)
    fpi = {}
    for it in json.load(open(f"{DATA}/fpi.json"))["items"]:
        tidn = it["team"]["$ref"].split("/teams/")[1].split("?")[0]
        for p in it["predictives"]:
            if p["name"] == "fpi": fpi[tid[tidn]] = p["value"]
    return teams, ix, conf, div, espn, games, fpi

# ------------------------------------------------------------------ ratings
def fit_ratings(teams, ix, games, fpi):
    n = len(teams); A = []; b = []; w = []
    for g in games:
        if g["final"] or g["line"] is None: continue
        r = np.zeros(n); r[ix[g["home"]]] = 1; r[ix[g["away"]]] = -1
        A.append(r); b.append(-g["line"] - HFA); w.append(1 / SIGMA_MKT ** 2)
    for t in teams:
        r = np.zeros(n); r[ix[t]] = 1; A.append(r); b.append(fpi[t]); w.append(1 / TAU_FPI ** 2)
    A, b, w = np.array(A), np.array(b), np.sqrt(np.array(w))
    sol = np.linalg.lstsq(A * w[:, None], b * w, rcond=None)[0]
    return sol

def pwin(rh, ra, neutral=False):
    return ND.cdf((rh - ra + (0 if neutral else HFA)) / SIGMA)

# ------------------------------------------------------------------ simulation
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("-n", type=int, default=100000)
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--fpi-only", action="store_true", help="sensitivity: ignore posted lines, use FPI ratings for every game")
    ap.add_argument("--no-by-seed", action="store_true", help="skip the per-seed playoff resample (faster team-odds runs)")
    ap.add_argument("--out", default=os.path.join(HERE, "latest_results.json"))
    a = ap.parse_args()
    if a.refresh: refresh()
    teams, ix, conf, div, espn, games, fpi = load()
    NT = len(teams)
    rating = fit_ratings(teams, ix, games, fpi)
    if a.fpi_only:
        rating = np.array([fpi[t] for t in teams])
        for g in games: g["line"] = None; g["p_ml"] = None

    # ---- base matrices from completed games
    W0 = np.zeros((NT, NT)); G = np.zeros((NT, NT)); P0 = np.zeros((NT, NT))
    for g in games:
        if not g["final"]: continue
        h, aw = ix[g["home"]], ix[g["away"]]; m = g["hs"] - g["as"]
        G[h, aw] += 1; G[aw, h] += 1; P0[h, aw] += m; P0[aw, h] -= m
        if m > 0: W0[h, aw] += 1
        elif m < 0: W0[aw, h] += 1
        else: W0[h, aw] += .5; W0[aw, h] += .5
    rem = [g for g in games if not g["final"]]
    R = len(rem)
    for g in rem:
        h, aw = ix[g["home"]], ix[g["away"]]; G[h, aw] += 1; G[aw, h] += 1
    # ---- verify against ESPN standings
    chk = []
    cf = np.array([conf[t] for t in teams]); dv = np.array([div[t] for t in teams])
    samec = cf[:, None] == cf[None, :]; samed = dv[:, None] == dv[None, :]
    Gdone = G.copy()
    for g in rem:
        h, aw = ix[g["home"]], ix[g["away"]]; Gdone[h, aw] -= 1; Gdone[aw, h] -= 1
    for t in teams:
        i = ix[t]; wn = W0[i].sum(); gm = Gdone[i].sum()
        mine = "%d-%d" % (wn, gm - wn) if wn == int(wn) else None
        e = espn[t]["overall"]
        wins = int(wn); ties = int(round((wn - wins) * 2)) if False else 0
        chk.append((t, W0[i].sum(), Gdone[i].sum(), e))
    bad = []
    for t, wn, gm, e in chk:
        parts = [int(x) for x in e.split("-")]
        ew = parts[0] + (0.5 * parts[2] if len(parts) > 2 else 0); eg = sum(parts)
        if abs(ew - wn) > 1e-9 or eg != gm: bad.append((t, wn, gm, e))
    print("standings check mismatches:", bad if bad else "none (all 32 teams' W-L-T match ESPN)")

    # ---- game win probabilities
    p_home = np.zeros(R); src = []
    for k, g in enumerate(rem):
        h, aw = ix[g["home"]], ix[g["away"]]
        pr = pwin(rating[h], rating[aw])
        if g["p_ml"] is not None: p_home[k] = g["p_ml"]; src.append("ml")
        elif g["line"] is not None: p_home[k] = ND.cdf(-g["line"] / SIGMA); src.append("spread")
        else: p_home[k] = pr; src.append("rating")
        g["p_home"] = float(p_home[k]); g["src"] = src[-1]
        g["p_rating"] = float(pr)
    mu = np.array([SIGMA * ND.inv_cdf(min(max(p, 1e-4), 1 - 1e-4)) for p in p_home])
    rng = np.random.default_rng(a.seed)
    N = a.n
    margin = rng.normal(mu[None, :], SIGMA, size=(N, R))
    hwin = margin > 0
    hi = np.array([ix[g["home"]] for g in rem]); ai = np.array([ix[g["away"]] for g in rem])

    nfc = [i for i in range(NT) if conf[teams[i]] == 1]
    divs = collections.defaultdict(list)
    for i in nfc: divs[div[teams[i]]].append(i)
    divnames = sorted(divs)
    afc = [i for i in range(NT) if conf[teams[i]] == 0]
    divsA = collections.defaultdict(list)
    for i in afc: divsA[div[teams[i]]].append(i)
    divnamesA = sorted(divsA)
    pw = np.zeros((NT, NT))
    for i in range(NT):
        for j in range(NT):
            if i != j and conf[teams[i]] == conf[teams[j]]: pw[i, j] = pwin(rating[i], rating[j])    # i hosts j
    psb = np.zeros((NT, NT))   # P(NFC team i beats AFC team j) at a neutral site
    for i in nfc:
        for j in afc: psb[i, j] = pwin(rating[i], rating[j], neutral=True)
    mi = ix[TEAM]
    seeds_all = np.zeros((N, NT), dtype=np.int8)
    stage = np.zeros((N, NT), dtype=np.int8)   # 0 miss,1 made playoffs,2 reached DIV,3 reached CCG,4 won NFC (reached SB)
    hosts = np.zeros((N, 3), dtype=bool)       # Vikings host WC / DIV / CCG
    played = np.zeros((N, 3), dtype=bool)      # Vikings play in WC / DIV / CCG
    divwin = np.zeros((N, 4), dtype=bool)      # per NFC division: not used
    final_w = np.zeros((N, NT), dtype=np.float32)
    urand = rng.random((N, 2, 3, 4)); usb = rng.random(N)

    CH = 5000
    t0 = time.time()
    for c0 in range(0, N, CH):
        c1 = min(N, c0 + CH); C = c1 - c0
        W = np.broadcast_to(W0, (C, NT, NT)).copy(); Pn = np.broadcast_to(P0, (C, NT, NT)).copy()
        hw = hwin[c0:c1]; mg = margin[c0:c1]
        for k in range(R):
            h, aw = hi[k], ai[k]
            W[:, h, aw] += hw[:, k]; W[:, aw, h] += ~hw[:, k]
            Pn[:, h, aw] += mg[:, k]; Pn[:, aw, h] -= mg[:, k]
        wins = W.sum(2); games_n = G.sum(1)
        pct = wins / games_n[None, :]
        wsum = W.sum(2); wsum[wsum == 0] = 1
        SOV = (W * pct[:, None, :]).sum(2) / wsum
        SOS = (G[None] * pct[:, None, :]).sum(2) / games_n[None, :]
        confrec = (W * samec[None]).sum(2) / (G * samec).sum(1)[None, :]
        divrec = (W * samed[None]).sum(2) / np.maximum((G * samed).sum(1), 1)[None, :]
        net = Pn.sum(2)
        final_w[c0:c1] = wins
        for s in range(C):
            seed = seed_nfc(W[s], G, net[s], pct[s], SOV[s], SOS[s], confrec[s], divrec[s], nfc, divs, divnames, rng)
            assert sorted(seed.values()) == list(range(1, 8))
            row = seeds_all[c0 + s]
            for t, sd in seed.items(): row[t] = sd
            seedA = seed_nfc(W[s], G, net[s], pct[s], SOV[s], SOS[s], confrec[s], divrec[s], afc, divsA, divnamesA, rng)
            assert sorted(seedA.values()) == list(range(1, 8))
            for t, sd in seedA.items(): row[t] = sd
            res = playoffs(seed, pw, urand[c0 + s, 0])
            resA = playoffs(seedA, pw, urand[c0 + s, 1])
            cn = [t for t, g_ in res["stage"].items() if g_ == 4][0]; ca = [t for t, g_ in resA["stage"].items() if g_ == 4][0]
            for t, stg in res["stage"].items(): stage[c0 + s, t] = stg
            for t, stg in resA["stage"].items(): stage[c0 + s, t] = stg
            stage[c0 + s, cn if usb[c0 + s] < psb[cn, ca] else ca] = 5
            if mi in seed:
                hosts[c0 + s] = [res["host"].get((r, mi), False) for r in range(3)]
                played[c0 + s] = [res["play"].get((r, mi), False) for r in range(3)]
        print(f"  sims {c1}/{N}  {time.time()-t0:.0f}s", file=sys.stderr)

    # ------------------------------------------------------------------ results
    S = seeds_all[:, mi]
    out = {"generated": datetime.datetime.now().astimezone().isoformat(timespec="seconds"), "n_sims": N, "seed": a.seed,
           "params": dict(sigma=SIGMA, hfa=HFA, sigma_market=SIGMA_MKT, tau_fpi=TAU_FPI)}
    pct_ = lambda x: round(100 * float(np.mean(x)), 2)
    wcP, dvP, ccP = hosts[:, 0], hosts[:, 1], hosts[:, 2]
    made = S > 0
    out["vikings"] = {
        "record_now": espn[TEAM]["overall"],
        "make_playoffs": pct_(made),
    }
    # division winner flag: seeds 1-4 == division winners
    dw = (S >= 1) & (S <= 4)
    out["vikings"]["win_division"] = pct_(dw)
    out["vikings"]["seed_dist"] = {str(k): pct_(S == k) for k in range(1, 8)}
    out["vikings"]["seed_dist"]["miss"] = pct_(S == 0)
    reach = {"wild_card": played[:, 0], "divisional": stage[:, mi] >= 2, "nfc_championship": stage[:, mi] >= 3, "super_bowl_(win_NFC)": stage[:, mi] >= 4}
    host = {"wild_card": wcP, "divisional": dvP, "nfc_championship": ccP}
    rounds = {}
    for r, rk in [("wild_card", "wild_card"), ("divisional", "divisional"), ("nfc_championship", "nfc_championship")]:
        rounds[r] = {"p_reach_round": pct_(reach[rk]), "p_host_unconditional": pct_(host[r]),
                     "p_host_given_reach": round(100 * float(host[r].sum() / max(reach[rk].sum(), 1)), 2)}
    out["vikings"]["rounds"] = rounds
    out["vikings"]["p_host_at_least_one"] = pct_(wcP | dvP | ccP)
    out["vikings"]["expected_home_playoff_games"] = round(float((wcP.astype(int) + dvP + ccP).mean()), 3)
    out["vikings"]["p_win_nfc"] = pct_(stage[:, mi] >= 4)
    wn = {}
    for k in range(1, 8):
        m = S == k
        pk = float(m.mean()); pw_ = float((stage[m, mi] >= 4).mean()) if m.any() else 0
        wn[str(k)] = {"p_seed": round(100 * pk, 2), "p_win_nfc_given_seed": round(100 * pw_, 2),
                      "contribution_pts": round(100 * pk * pw_, 2),
                      "p_reach_nfcc_given_seed": round(100 * float((stage[m, mi] >= 3).mean()), 2) if m.any() else 0,
                      "p_reach_divisional_given_seed": round(100 * float((stage[m, mi] >= 2).mean()), 2) if m.any() else 0}
    out["vikings"]["win_nfc_by_seed"] = wn
    out["vikings"]["p_reach_super_bowl"] = pct_(stage[:, mi] >= 4)
    out["vikings"]["p_win_super_bowl"] = pct_(stage[:, mi] == 5)

    # ---- by-seed playoff outcomes, with the playoff bracket re-simulated many times per season-sim
    #      (so rare seeds such as #1 are not limited by how few season sims produced them)
    if a.no_by_seed:
        out["vikings"]["by_seed"] = {}
        out["vikings"]["by_seed_note"] = "Skipped (--no-by-seed)."
        bs = {}
    if not a.no_by_seed:
        TARGET = 40000
        bs = {}
        for k in range(1, 8):
            idx = np.where(S == k)[0]
            if len(idx) == 0: continue
            reps = int(min(400, max(1, math.ceil(TARGET / len(idx)))))
            cnt = collections.Counter()
            for i0 in idx:
                row = seeds_all[i0]
                sN = {t: int(row[t]) for t in nfc if row[t] > 0}; sA = {t: int(row[t]) for t in afc if row[t] > 0}
                for _ in range(reps):
                    u = rng.random((2, 3, 4)); usb_ = rng.random()
                    rN = playoffs(sN, pw, u[0]); st = rN["stage"][mi]
                    cnt["n"] += 1; cnt["play_wc"] += rN["play"].get((0, mi), False)
                    cnt["divisional"] += st >= 2; cnt["nfcc"] += st >= 3; cnt["win_nfc"] += st >= 4
                    for r_, nm in enumerate(["host_wc", "host_div", "host_nfcc"]): cnt[nm] += rN["host"].get((r_, mi), False)
                    cnt["host_any"] += any(rN["host"].get((r_, mi), False) for r_ in range(3))
                    if st >= 4:
                        rA = playoffs(sA, pw, u[1]); ca = [t for t, g_ in rA["stage"].items() if g_ == 4][0]
                        cnt["win_sb"] += usb_ < psb[mi, ca]
            n_ = cnt["n"]; f = lambda key: round(100 * cnt[key] / n_, 2)
            pk = float((S == k).mean())
            bs[str(k)] = {"p_seed": round(100 * pk, 2), "n_season_sims": int(len(idx)), "playoff_resamples": int(n_),
                          "p_host_wc": f("host_wc"), "p_host_div": f("host_div"), "p_host_nfcc": f("host_nfcc"), "p_host_any": f("host_any"),
                          "p_reach_divisional": f("divisional"), "p_reach_nfcc": f("nfcc"),
                          "p_reach_sb": f("win_nfc"), "p_win_sb": f("win_sb"),
                          "contribution_reach_sb_pts": round(100 * pk * cnt["win_nfc"] / n_, 3),
                          "contribution_win_sb_pts": round(100 * pk * cnt["win_sb"] / n_, 3)}
        out["vikings"]["by_seed"] = bs
        out["vikings"]["by_seed_note"] = "Playoff outcomes conditional on final Vikings seed; bracket re-simulated ~%d times for each seed (season sims reused)." % TARGET
    # AFC strength used for the Super Bowl: neutral-site rating-based P(NFC team beats AFC champion)
    afc_champs = collections.Counter()
    for i in afc: afc_champs[teams[i]] = float((stage[:, i] >= 4).mean())
    out["afc_champion_probs"] = {t: round(100 * p, 2) for t, p in afc_champs.most_common(8)}
    out["vikings"]["sb_pick_prob_vs_avg_afc_champ"] = round(100 * float(np.mean([psb[mi, j] * afc_champs[teams[j]] for j in afc]) * len(afc)), 2)
    def team_row(i):
        return {"record": espn[teams[i]]["overall"], "rating": round(float(rating[i]), 2),
            "fpi": round(fpi[teams[i]], 2), "p_playoffs": pct_(seeds_all[:, i] > 0), "p_div": pct_((seeds_all[:, i] >= 1) & (seeds_all[:, i] <= 4)),
            "p_seed1": pct_(seeds_all[:, i] == 1), "p_win_nfc": pct_(stage[:, i] >= 4), "p_win_sb": pct_(stage[:, i] == 5), "exp_wins": round(float(final_w[:, i].mean()), 2),
            "seed_dist": {str(k): pct_(seeds_all[:, i] == k) for k in range(1, 8)},
            "p_host_any": None}
    out["nfc_all_teams"] = {teams[i]: team_row(i) for i in nfc}
    out["afc_all_teams"] = {teams[i]: team_row(i) for i in afc}

    # ---- swing games: condition on each remaining game's result
    ehg = wcP.astype(float) + dvP + ccP
    base = {"exp_home_games": float(ehg.mean()), "p_seed1": float((S == 1).mean()), "p_div": float(dw.mean()), "p_host_any": float((ehg > 0).mean()), "p_win_nfc": float((stage[:, mi] >= 4).mean())}
    sw = []
    for k, g in enumerate(rem):
        h = hwin[:, k]
        if h.all() or (~h).all(): continue
        ent = {"game": f"wk{g['week']} {g['away']} @ {g['home']}", "p_home_win": round(g["p_home"], 3), "prob_source": g["src"]}
        for nm, arr in [("exp_home_games", ehg), ("p_seed1", S == 1), ("p_div", dw), ("p_host_any", ehg > 0), ("p_win_nfc", stage[:, mi] >= 4)]:
            ent[nm + "_if_home_wins"] = round(100 * float(arr[h].mean()), 2) if nm != "exp_home_games" else round(float(arr[h].mean()), 3)
            ent[nm + "_if_away_wins"] = round(100 * float(arr[~h].mean()), 2) if nm != "exp_home_games" else round(float(arr[~h].mean()), 3)
        ent["swing_exp_home_games"] = round(abs(ent["exp_home_games_if_home_wins"] - ent["exp_home_games_if_away_wins"]), 3)
        ent["swing_p_host_any_pts"] = round(abs(ent["p_host_any_if_home_wins"] - ent["p_host_any_if_away_wins"]), 2)
        ent["swing_p_div_pts"] = round(abs(ent["p_div_if_home_wins"] - ent["p_div_if_away_wins"]), 2)
        ent["swing_p_seed1_pts"] = round(abs(ent["p_seed1_if_home_wins"] - ent["p_seed1_if_away_wins"]), 2)
        sw.append(ent)
    sw.sort(key=lambda e: -e["swing_p_host_any_pts"])
    out["game_conditionals"] = {e["game"]: e for e in sw}
    out["swing_games_by_p_host_any"] = sw[:15]
    out["swing_games_by_p_div"] = sorted(sw, key=lambda e: -e["swing_p_div_pts"])[:10]
    out["swing_games_by_p_seed1"] = sorted(sw, key=lambda e: -e["swing_p_seed1_pts"])[:10]

    # ---- Vikings scenario tables
    vw = final_w[:, mi]
    tab = {}
    for w_ in sorted(set(vw.tolist())):
        m = vw == w_
        if m.sum() < 30: continue
        tab[f"{w_:g} wins ({w_:g}-{17-w_:g})"] = {"p_scenario": pct_(m), "p_div": round(100 * float(dw[m].mean()), 2),
              "p_seed1": round(100 * float((S[m] == 1).mean()), 2), "p_playoffs": round(100 * float(made[m].mean()), 2),
              "p_host_wc": round(100 * float(wcP[m].mean()), 2), "p_host_any": round(100 * float((ehg[m] > 0).mean()), 2),
              "p_win_nfc": round(100 * float((stage[m, mi] >= 4).mean()), 2)}
    out["vikings_by_final_wins"] = tab
    # remaining-game win-out and by Bears wins
    mn = [k for k, g in enumerate(rem) if TEAM in (g["home"], g["away"])]
    vwin = np.stack([hwin[:, k] if rem[k]["home"] == TEAM else ~hwin[:, k] for k in mn], 1)
    wo = vwin.all(1)
    ch = ix["CHI"]; dt = ix["DET"]
    wot = {}
    for cw in sorted(set(final_w[wo, ch].tolist())):
        m = wo & (final_w[:, ch] == cw)
        if m.sum() < 20: continue
        wot[f"CHI finishes {cw:g}-{17-cw:g}"] = {"p": pct_(m), "p_div": round(100 * float(dw[m].mean()), 2), "p_seed1": round(100 * float((S[m] == 1).mean()), 2)}
    out["vikings_win_out_by_bears_wins"] = wot
    # ---- what #1 seed requires: Vikings final wins x SF losses in their remaining games
    sf = ix["SF"]
    sfk = [k for k, g in enumerate(rem) if "SF" in (g["home"], g["away"])]
    sfl = np.stack([(~hwin[:, k]) if rem[k]["home"] == "SF" else hwin[:, k] for k in sfk], 1).sum(1)
    tab1 = []
    for w_ in (11, 12, 13, 14):
        for l_ in range(len(sfk) + 1):
            m = (vw == w_) & (sfl == l_)
            if m.sum() == 0: continue
            tab1.append({"vikings_final_wins": w_, "vikings_record": f"{w_}-{17-w_}", "sf_remaining_losses": l_,
                         "sf_final_record": f"{int(11 + len(sfk) - l_)}-{int(1 + l_)}", "n": int(m.sum()), "p_cell": round(100 * float(m.mean()), 3),
                         "p_seed1": round(100 * float((S[m] == 1).mean()), 2)})
    out["seed1_requirements"] = {"sf_games": [f"wk{rem[k]['week']} {rem[k]['away']} @ {rem[k]['home']} (SF win prob {rem[k]['p_home'] if rem[k]['home']=='SF' else 1-rem[k]['p_home']:.3f})" for k in sfk],
        "p_sf_remaining_losses": {str(l_): pct_(sfl == l_) for l_ in range(len(sfk) + 1)}, "table": tab1,
        "p_seed1_given_vikings_win_out_and_sf_loses_at_least_3": round(100 * float((S[wo & (sfl >= 3)] == 1).mean()), 2) if (wo & (sfl >= 3)).any() else None,
        "p_win_out_and_sf_loses_at_least_3": pct_(wo & (sfl >= 3)),
        "p_vikings_seed1_and_sf_loses_ge3": pct_((S == 1) & (sfl >= 3)),
        "p_sf_seed1": pct_(seeds_all[:, sf] == 1), "p_chi_seed1": pct_(seeds_all[:, ix["CHI"]] == 1), "p_det_seed1": pct_(seeds_all[:, ix["DET"]] == 1)}
    out["seed1_requirements"]["p_seed1_given_sf_losses"] = {str(l_): round(100 * float((S[sfl == l_] == 1).mean()), 2) for l_ in range(len(sfk) + 1) if (sfl == l_).any()}
    # bye value: seed-1 case is the 'bye' column in by_seed
    out["vikings_win_out"] = {"p_win_out": pct_(wo), "p_div": round(100 * float(dw[wo].mean()), 2),
                              "p_seed1": round(100 * float((S[wo] == 1).mean()), 2), "p_win_nfc": round(100 * float((stage[wo, mi] >= 4).mean()), 2)}
    # which seeds does a division title require

    # ---- Vikings vs division rivals (two key games) and NFC-title path
    def gidx(wk, away, home):
        for k, g in enumerate(rem):
            if g["week"] == wk and g["away"] == away and g["home"] == home: return k
        return None
    kd, kc = gidx(15, "DET", "MIN"), gidx(18, "CHI", "MIN")
    if kd is not None and kc is not None:
        t2 = {}
        for nm, md in [("beat DET", hwin[:, kd]), ("lose to DET", ~hwin[:, kd])]:
            for nm2, mc in [("beat CHI", hwin[:, kc]), ("lose to CHI", ~hwin[:, kc])]:
                m = md & mc
                t2[f"{nm} (wk15) & {nm2} (wk18)"] = {"p_scenario": pct_(m), "p_div": round(100 * float(dw[m].mean()), 2),
                    "p_host_wc": round(100 * float(wcP[m].mean()), 2), "p_host_any": round(100 * float((ehg[m] > 0).mean()), 2),
                    "p_playoffs": round(100 * float(made[m].mean()), 2), "p_win_nfc": round(100 * float((stage[m, mi] >= 4).mean()), 2)}
        out["vikings_vs_DET_CHI_games"] = t2
    wnfc = stage[:, mi] >= 4
    out["win_nfc_path"] = {"p_win_nfc": pct_(wnfc),
        "p_win_nfc_given_host_any_game": round(100 * float(wnfc[ehg > 0].mean()), 2),
        "p_win_nfc_given_no_home_game": round(100 * float(wnfc[(ehg == 0) & made].mean()), 2),
        "share_of_nfc_titles_with_0_home_games": round(100 * float((ehg[wnfc] == 0).mean()), 2),
        "share_of_nfc_titles_won_as_division_winner": round(100 * float(dw[wnfc].mean()), 2),
        "p_win_nfc_given_reach_nfcc": round(100 * float(wnfc.sum() / max((stage[:, mi] >= 3).sum(), 1)), 2),
        "p_win_nfc_given_reach_divisional": round(100 * float(wnfc.sum() / max((stage[:, mi] >= 2).sum(), 1)), 2)}
    out["vikings_remaining_games"] = [{"week": rem[k]["week"], "game": f"{rem[k]['away']} @ {rem[k]['home']}", "vikings_win_prob": round(float(vwin[:, j].mean()), 3), "line_home": rem[k]["line"], "prob_source": rem[k]["src"]} for j, k in enumerate(mn)]
    out["remaining_games"] = [{"week": g["week"], "away": g["away"], "home": g["home"], "p_home": round(g["p_home"], 4), "src": g["src"], "line_home": g["line"], "ml": g.get("ml")} for g in rem]
    out["ratings_neutral_pts"] = {teams[i]: round(float(rating[i]), 2) for i in range(NT)}
    json.dump(out, open(a.out, "w"), indent=1)
    snap = a.out.replace("latest_results.json", "results_" + datetime.date.today().isoformat() + ".json")
    if snap != a.out: json.dump(out, open(snap, "w"), indent=1)
    print(json.dumps({k: out[k] for k in ["vikings"]}, indent=1))

# ------------------------------------------------------------------ tiebreakers
def pick_best(group, kind, W, G, net, pct, SOV, SOS, confrec, divrec, samediv, rng):
    group = list(group)
    while len(group) > 1:
        reduced = False
        crits = ["h2h", "div", "common", "conf", "sov", "sos", "net"] if kind == "div" else ["h2h", "conf", "common", "sov", "sos", "net"]
        for c in crits:
            vals = {}
            if c == "h2h":
                gm = {t: sum(G[t, u] for u in group if u != t) for t in group}
                if min(gm.values()) == 0: continue
                if len(set(gm.values())) == 1:
                    vals = {t: sum(W[t, u] for u in group if u != t) / gm[t] for t in group}
                else:
                    sw = [t for t in group if all(W[t, u] > 0 for u in group if u != t)]
                    if not sw: continue
                    vals = {t: (1.0 if t in sw else 0.0) for t in group}
            elif c == "div":
                vals = {t: divrec[t] for t in group}
            elif c == "common":
                com = [j for j in range(len(G)) if all(G[t, j] > 0 for t in group)]
                if not com: continue
                cnt = {t: sum(G[t, j] for j in com) for t in group}
                if min(cnt.values()) < 4: continue
                vals = {t: sum(W[t, j] for j in com) / cnt[t] for t in group}
            elif c == "conf": vals = {t: confrec[t] for t in group}
            elif c == "sov": vals = {t: SOV[t] for t in group}
            elif c == "sos": vals = {t: -SOS[t] for t in group}   # lower SOS is better
            elif c == "net": vals = {t: net[t] for t in group}
            mx = max(vals.values())
            sub = [t for t in group if abs(vals[t] - mx) < 1e-9]
            if len(sub) < len(group):
                group = sub; reduced = True; break
        if not reduced:
            group = [group[int(rng.integers(len(group)))]]   # coin toss
    return group[0]

def seed_nfc(W, G, net, pct, SOV, SOS, confrec, divrec, nfc, divs, divnames, rng):
    kw = dict(W=W, G=G, net=net, pct=pct, SOV=SOV, SOS=SOS, confrec=confrec, divrec=divrec, samediv=None, rng=rng)
    divorder = {}
    for dn in divnames:
        rest = list(divs[dn]); order = []
        while rest:
            # teams tied on pct with the top
            top = max(pct[t] for t in rest)
            grp = [t for t in rest if abs(pct[t] - top) < 1e-9]
            b = pick_best(grp, "div", **kw) if len(grp) > 1 else grp[0]
            order.append(b); rest.remove(b)
        divorder[dn] = order
    winners = [divorder[dn][0] for dn in divnames]
    ordw = []; rest = list(winners)
    while rest:
        top = max(pct[t] for t in rest); grp = [t for t in rest if abs(pct[t] - top) < 1e-9]
        b = pick_best(grp, "conf", **kw) if len(grp) > 1 else grp[0]
        ordw.append(b); rest.remove(b)
    seeds = {t: i + 1 for i, t in enumerate(ordw)}
    pool = [t for t in nfc if t not in winners]
    divof = {t: dn for dn in divnames for t in divs[dn]}
    for s in (5, 6, 7):
        top = max(pct[t] for t in pool); grp = [t for t in pool if abs(pct[t] - top) < 1e-9]
        if len(grp) > 1:
            best = {}
            for t in grp:   # highest-ranked per division
                d = divof[t]
                if d not in best or divorder[d].index(t) < divorder[d].index(best[d]): best[d] = t
            grp = list(best.values())
        b = pick_best(grp, "conf", **kw) if len(grp) > 1 else grp[0]
        seeds[b] = s; pool.remove(b)
    return seeds

def playoffs(seed, pw, u):
    by = {s: t for t, s in seed.items()}
    stage = {t: 1 for t in seed}; host = {}; play = {}
    def game(r, hm, aw, ui):
        host[(r, hm)] = True; play[(r, hm)] = True; play[(r, aw)] = True
        return hm if u[r, ui] < pw[hm, aw] else aw
    alive = []
    wc = [game(0, by[2], by[7], 0), game(0, by[3], by[6], 1), game(0, by[4], by[5], 2)]
    for t in by.values(): pass
    surv = [by[1]] + wc
    for t in surv: stage[t] = 2
    surv.sort(key=lambda t: seed[t])
    dv = [game(1, surv[0], surv[3], 0), game(1, surv[1], surv[2], 1)]
    for t in dv: stage[t] = 3
    dv.sort(key=lambda t: seed[t])
    ch = game(2, dv[0], dv[1], 0)
    stage[ch] = 4
    return {"stage": stage, "host": host, "play": play}

if __name__ == "__main__":
    main()

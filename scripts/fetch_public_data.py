#!/usr/bin/env python3
"""Download public 2026 NFL inputs and write compact fixtures for Skol Ledger.

Sources: ESPN site API, ESPN FPI, nflverse GitHub releases, Polymarket Gamma/CLOB,
public RSS, Open-Meteo. Nothing here is invented: missing fields stay null.
"""
from __future__ import annotations

import csv
import json
import math
import os
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(ROOT, "data", "fixtures")
SIMDATA = os.path.join(ROOT, "sim", "data")
RAW = os.path.join(ROOT, "data", "raw")
os.makedirs(FIX, exist_ok=True)
os.makedirs(SIMDATA, exist_ok=True)
os.makedirs(RAW, exist_ok=True)

UA = {"User-Agent": "SkolLedger/1.0 (public NFL research; contact via repo)"}
SEASON = 2026
ALIAS = {"LA": "LAR", "WAS": "WSH", "WSH": "WSH", "JAC": "JAX", "ARZ": "ARI", "OAK": "LV", "SD": "LAC", "STL": "LAR"}

warnings: list[str] = []
sources: list[dict] = []


def get_bytes(url: str, timeout: int = 90) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def get_json(url: str, timeout: int = 60):
    return json.loads(get_bytes(url, timeout))


def note_source(name: str, url: str, ok: bool, detail: str = ""):
    sources.append({"name": name, "url": url, "ok": ok, "detail": detail})
    print(("OK " if ok else "NO ") + name + (f" — {detail}" if detail else ""))


def fnum(x):
    if x is None:
        return None
    s = str(x).strip()
    if s == "" or s.upper() in {"NA", "NAN", "NULL", "NONE"}:
        return None
    try:
        v = float(s)
    except ValueError:
        return None
    if math.isnan(v) or math.isinf(v):
        return None
    return v


def canon(abbr: str | None) -> str | None:
    if not abbr:
        return None
    a = abbr.strip().upper()
    return ALIAS.get(a, a)


def parse_home_line(details: str | None, home: str, away: str):
    if not details:
        return None
    parts = str(details).replace("PK", "EVEN").split()
    if not parts:
        return None
    if parts[0].upper() == "EVEN":
        return 0.0
    if len(parts) < 2:
        return None
    try:
        pts = abs(float(parts[1]))
    except ValueError:
        return None
    if parts[0] == home:
        return -pts
    if parts[0] == away:
        return pts
    return None


def money_from_odds(o: dict | None):
    if not o:
        return None, None, None, None
    ml = o.get("moneyline") or {}
    def close(side):
        node = ml.get(side) or {}
        if isinstance(node, dict):
            c = node.get("close") or node
            if isinstance(c, dict):
                return c.get("odds") or c.get("moneyLine")
        return None
    def opened(side):
        node = ml.get(side) or {}
        if isinstance(node, dict):
            op = node.get("open") or {}
            if isinstance(op, dict):
                return op.get("odds")
        return None
    home_ml = close("home")
    away_ml = close("away")
    if home_ml is None:
        home_ml = (o.get("homeTeamOdds") or {}).get("moneyLine")
    if away_ml is None:
        away_ml = (o.get("awayTeamOdds") or {}).get("moneyLine")
    return home_ml, away_ml, opened("home"), opened("away")


def compact_event(ev: dict, week: int, season: int) -> dict | None:
    comps = ev.get("competitions") or []
    if not comps:
        return None
    c = comps[0]
    home = away = None
    for comp in c.get("competitors") or []:
        row = {
            "abbr": canon(comp["team"]["abbreviation"]),
            "name": comp["team"].get("displayName") or comp["team"].get("name"),
            "id": comp["team"].get("id"),
            "score": None if comp.get("score") in (None, "") else int(float(comp["score"])),
            "record": next((r.get("summary") for r in (comp.get("records") or []) if r.get("name") == "overall"), None),
        }
        if comp.get("homeAway") == "home":
            home = row
        else:
            away = row
    if not home or not away:
        return None
    status = (c.get("status") or {}).get("type") or {}
    odds = (c.get("odds") or [None])[0] or {}
    venue = c.get("venue") or {}
    home_ml, away_ml, home_open, away_open = money_from_odds(odds)
    weather = ev.get("weather") or {}
    return {
        "id": ev.get("id"),
        "season": season,
        "week": week,
        "date": ev.get("date"),
        "name": ev.get("shortName"),
        "completed": bool(status.get("completed")),
        "state": status.get("state"),
        "detail": status.get("shortDetail") or status.get("detail"),
        "home": home["abbr"],
        "away": away["abbr"],
        "homeName": home["name"],
        "awayName": away["name"],
        "homeId": home["id"],
        "awayId": away["id"],
        "homeScore": home["score"] if status.get("completed") else None,
        "awayScore": away["score"] if status.get("completed") else None,
        "lineHome": parse_home_line(odds.get("details"), home["abbr"], away["abbr"]),
        "lineDetail": odds.get("details"),
        "total": fnum(odds.get("overUnder")),
        "spread": fnum(odds.get("spread")),
        "book": ((odds.get("provider") or {}).get("displayName")),
        "mlHome": None if home_ml is None else str(home_ml),
        "mlAway": None if away_ml is None else str(away_ml),
        "mlHomeOpen": None if home_open is None else str(home_open),
        "mlAwayOpen": None if away_open is None else str(away_open),
        "venue": venue.get("fullName"),
        "city": (venue.get("address") or {}).get("city"),
        "indoor": venue.get("indoor"),
        "neutral": bool(c.get("neutralSite")),
        "broadcast": (c.get("broadcast") or [None])[0] if isinstance(c.get("broadcast"), list) else c.get("broadcast"),
        "weather": {
            "display": weather.get("displayValue") or weather.get("conditionId"),
            "temp": weather.get("temperature"),
            "high": weather.get("highTemperature"),
            "precip": weather.get("precipitation"),
            "condition": (weather.get("condition") or {}).get("text") if isinstance(weather.get("condition"), dict) else weather.get("condition"),
        } if weather else None,
    }


def fetch_scoreboards(season: int, save_raw: bool) -> list[dict]:
    games = []
    def one(week: int):
        url = f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week={week}&dates={season}"
        try:
            data = get_json(url)
        except Exception as e:
            warnings.append(f"scoreboard {season} week {week}: {e}")
            return week, None
        if save_raw:
            path = os.path.join(SIMDATA if season == SEASON else RAW, f"sb_{season}_{week}.json")
            with open(path, "wb") as f:
                f.write(json.dumps(data).encode())
        out = []
        for ev in data.get("events") or []:
            row = compact_event(ev, week, season)
            if row:
                out.append(row)
        return week, out
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(one, w) for w in range(1, 19)]
        for fut in as_completed(futs):
            week, rows = fut.result()
            if rows is None:
                continue
            games.extend(rows)
            print(f"  scoreboard {season} wk {week}: {len(rows)} games")
    games.sort(key=lambda g: (g["week"], g["date"] or "", g["away"], g["home"]))
    return games


def fetch_standings():
    url = f"https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season={SEASON}&level=3"
    data = get_json(url)
    with open(os.path.join(SIMDATA, "standings.json"), "w") as f:
        json.dump(data, f)
    teams = []
    for ci, conf in enumerate(data["children"]):
        conf_name = "AFC" if "American" in conf.get("name", "") else "NFC" if "National" in conf.get("name", "") else conf.get("abbreviation") or conf.get("name")
        for div in conf["children"]:
            div_name = div.get("name") or div.get("abbreviation")
            for e in div["standings"]["entries"]:
                stats = {s["name"]: s.get("displayValue") for s in e["stats"]}
                raw = {s["name"]: s.get("value") for s in e["stats"]}
                abbr = canon(e["team"]["abbreviation"])
                teams.append({
                    "abbr": abbr,
                    "name": e["team"].get("displayName"),
                    "short": e["team"].get("shortDisplayName") or e["team"].get("name"),
                    "id": e["team"].get("id"),
                    "conf": conf_name,
                    "division": div_name,
                    "wins": int(raw.get("wins") or 0),
                    "losses": int(raw.get("losses") or 0),
                    "ties": int(raw.get("ties") or 0),
                    "record": stats.get("overall"),
                    "winPct": fnum(raw.get("winPercent")),
                    "pf": fnum(raw.get("pointsFor")),
                    "pa": fnum(raw.get("pointsAgainst")),
                    "diff": fnum(raw.get("pointDifferential")),
                    "streak": stats.get("streak"),
                    "seed": None if raw.get("playoffSeed") is None else int(raw.get("playoffSeed")),
                    "clincher": stats.get("clincher"),
                    "home": stats.get("Home"),
                    "road": stats.get("Road"),
                    "divRecord": stats.get("vs. Div.") or stats.get("divisionRecord"),
                    "confRecord": stats.get("vs. Conf."),
                    "confIndex": ci,
                })
    note_source("ESPN standings", url, True, f"{len(teams)} teams")
    return teams


def fetch_fpi(id_to_abbr: dict):
    url = f"https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/{SEASON}/powerindex?limit=40"
    data = get_json(url)
    with open(os.path.join(SIMDATA, "fpi.json"), "w") as f:
        json.dump(data, f)
    out = {}
    for it in data.get("items") or []:
        ref = (it.get("team") or {}).get("$ref") or ""
        m = re.search(r"/teams/(\d+)", ref)
        if not m:
            continue
        abbr = id_to_abbr.get(m.group(1))
        if not abbr:
            warnings.append(f"FPI team id {m.group(1)} unmatched")
            continue
        preds = {p["name"]: p.get("value") for p in it.get("predictives") or []}
        disp = {p["name"]: p.get("displayValue") for p in it.get("predictives") or []}
        out[abbr] = {
            "fpi": fnum(preds.get("fpi")),
            "fpiRank": fnum(preds.get("fpirank")),
            "fpiDisplay": disp.get("fpi"),
            "projWins": fnum(preds.get("projectedw")),
            "projLosses": fnum(preds.get("projectedl")),
            "epaOffense": fnum(preds.get("epaoffense")),
            "epaDefense": fnum(preds.get("epadefense")),
            "epaST": fnum(preds.get("epaspecialteams")),
            "pWinDiv": fnum(preds.get("probwindiv")),
            "pPlayoffs": fnum(preds.get("probmakeplayoffs")),
            "pWinConf": fnum(preds.get("probwinconf")),
            "pMakeCcg": fnum(preds.get("probmakeconfchamp")),
            "pWinTitle": fnum(preds.get("probwintitle")),
            "sosRank": fnum(preds.get("avgsosrank")),
            "sosRemainingRank": fnum(preds.get("sosremainingrank")),
            "updated": it.get("lastUpdated"),
        }
    note_source("ESPN FPI", url, True, f"{len(out)} teams")
    return out


def fetch_injuries(id_to_abbr: dict):
    url = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/injuries"
    data = get_json(url, timeout=90)
    rows = []
    for team in data.get("injuries") or []:
        abbr = id_to_abbr.get(str(team.get("id"))) or canon(team.get("abbreviation") or "")
        if not abbr:
            abbr = canon((team.get("team") or {}).get("abbreviation") or "")
        for inj in team.get("injuries") or []:
            ath = inj.get("athlete") or {}
            pos = ath.get("position") or {}
            rows.append({
                "team": abbr or canon(team.get("displayName")),
                "teamName": team.get("displayName"),
                "player": ath.get("displayName"),
                "playerId": ath.get("id"),
                "position": pos.get("abbreviation") if isinstance(pos, dict) else None,
                "status": inj.get("status"),
                "detail": (inj.get("type") or {}).get("description") if isinstance(inj.get("type"), dict) else inj.get("type"),
                "comment": inj.get("shortComment") or inj.get("longComment"),
                "date": inj.get("date"),
            })
    # If team abbr missing, try to recover from display name later in app; drop empties without player
    rows = [r for r in rows if r.get("player")]
    note_source("ESPN injuries", url, True, f"{len(rows)} rows")
    return rows


def fetch_news(team_id: str | None):
    items = []
    urls = [
        f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=40&team={team_id}" if team_id else None,
        "https://site.api.espn.com/apis/site/v2/sports/football/nfl/news?limit=40",
    ]
    for url in urls:
        if not url:
            continue
        try:
            data = get_json(url)
        except Exception as e:
            warnings.append(f"espn news {url}: {e}")
            note_source("ESPN news", url, False, str(e)[:160])
            continue
        for a in data.get("articles") or []:
            href = (((a.get("links") or {}).get("web") or {}).get("href"))
            items.append({
                "id": f"espn-{a.get('id')}",
                "source": "ESPN",
                "sourceType": "article",
                "headline": a.get("headline"),
                "body": a.get("description"),
                "url": href,
                "publishedAt": a.get("published"),
                "image": ((a.get("images") or [{}])[0] or {}).get("url") if a.get("images") else None,
            })
        note_source("ESPN news", url, True, f"{len(data.get('articles') or [])} articles")
    feeds = [
        ("Vikings.com", "https://www.vikings.com/rss/news", True),
        ("Star Tribune", "https://www.startribune.com/sports/minnesota-vikings/rss2.0.xml", True),
        ("Pro Football Talk", "https://profootballtalk.nbcsports.com/feed/", False),
        ("ESPN NFL RSS", "https://www.espn.com/espn/rss/nfl/news", False),
        ("NFL.com", "https://www.nfl.com/rss/rsslanding?searchString=vikings", False),
        ("Zone Coverage", "https://zonecoverage.com/feed/", False),
        ("Zone Coverage Vikings", "https://zonecoverage.com/category/minnesota-vikings/feed/", True),
    ]
    for name, url, team_feed in feeds:
        try:
            raw = get_bytes(url, timeout=25)
            root = ET.fromstring(raw)
        except Exception as e:
            warnings.append(f"rss {name}: {e}")
            note_source(name, url, False, str(e)[:140])
            continue
        count = 0
        for item in root.iter("item"):
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            desc = re.sub("<[^>]+>", " ", item.findtext("description") or "")
            desc = re.sub(r"\s+", " ", desc).strip()[:500]
            pub = item.findtext("pubDate")
            blob = f"{title} {desc}"
            if not team_feed and not re.search(r"viking|minnesota", blob, re.I):
                continue
            items.append({
                "id": f"rss-{abs(hash(link or title)) % 10**12}",
                "source": name,
                "sourceType": "article",
                "headline": title,
                "body": desc,
                "url": link,
                "publishedAt": pub,
                "image": None,
            })
            count += 1
        note_source(name, url, True, f"{count} kept")
    # dedupe by url or headline
    seen = set()
    uniq = []
    for it in items:
        key = (it.get("url") or it.get("headline") or "").split("?")[0].lower()
        if not key or key in seen or not it.get("headline"):
            continue
        seen.add(key)
        uniq.append(it)
    return uniq


def fetch_polymarket():
    events = {}
    queries = ["Minnesota Vikings", "Vikings", "NFC North 2026", "Super Bowl LXI", "Super Bowl 2027"]
    for q in queries:
        url = "https://gamma-api.polymarket.com/public-search?q=" + urllib.parse.quote(q)
        try:
            data = get_json(url)
        except Exception as e:
            warnings.append(f"polymarket search {q}: {e}")
            note_source("Polymarket search", url, False, str(e)[:140])
            continue
        n = 0
        for ev in data.get("events") or []:
            events[str(ev.get("id"))] = ev
            n += 1
        note_source("Polymarket search", url, True, f"{n} events")
    markets = []
    for ev in events.values():
        title = ev.get("title") or ""
        blob = title + " " + (ev.get("description") or "")
        ev_markets = ev.get("markets") or []
        mentions = bool(re.search(r"viking|minnesota", blob, re.I))
        for m in ev_markets:
            q = m.get("question") or m.get("groupItemTitle") or title
            outcomes = m.get("outcomes")
            if isinstance(outcomes, str):
                try:
                    outcomes = json.loads(outcomes)
                except Exception:
                    outcomes = [outcomes]
            prices = m.get("outcomePrices")
            if isinstance(prices, str):
                try:
                    prices = json.loads(prices)
                except Exception:
                    prices = None
            joined = " ".join(str(x) for x in (outcomes or [])) + " " + str(q)
            if not mentions and not re.search(r"viking|minnesota", joined, re.I):
                continue
            tokens = m.get("clobTokenIds")
            if isinstance(tokens, str):
                try:
                    tokens = json.loads(tokens)
                except Exception:
                    tokens = None
            markets.append({
                "eventId": ev.get("id"),
                "eventTitle": title,
                "eventSlug": ev.get("slug"),
                "question": q,
                "slug": m.get("slug"),
                "outcomes": outcomes,
                "prices": [fnum(p) for p in prices] if isinstance(prices, list) else None,
                "volume": fnum(m.get("volume")),
                "liquidity": fnum(m.get("liquidity")),
                "endDate": m.get("endDate") or ev.get("endDate"),
                "tokens": tokens,
                "closed": m.get("closed"),
                "url": f"https://polymarket.com/event/{ev.get('slug')}" if ev.get("slug") else None,
            })
    # price history for a handful of Vikings-specific markets
    hist_budget = 0
    for m in markets:
        if hist_budget >= 8:
            break
        tokens = m.get("tokens") or []
        if not tokens:
            continue
        if not re.search(r"viking|minnesota", (m.get("question") or "") + (m.get("eventTitle") or ""), re.I):
            continue
        token = tokens[0]
        url = f"https://clob.polymarket.com/prices-history?market={token}&interval=max&fidelity=180"
        try:
            hist = get_json(url)
        except Exception as e:
            warnings.append(f"polymarket history: {e}")
            continue
        series = hist.get("history") if isinstance(hist, dict) else None
        if not series:
            continue
        # downsample to <= 80 points
        if len(series) > 80:
            step = len(series) / 80
            series = [series[int(i * step)] for i in range(80)]
        m["history"] = [{"t": p.get("t"), "p": p.get("p")} for p in series]
        hist_budget += 1
    note_source("Polymarket markets", "https://gamma-api.polymarket.com/public-search", True, f"{len(markets)} Vikings-related markets, {hist_budget} histories")
    return markets


def download(url: str, path: str):
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        print("  cached", os.path.basename(path))
        return
    print("  downloading", os.path.basename(path))
    data = get_bytes(url, timeout=180)
    with open(path, "wb") as f:
        f.write(data)


def load_csv(path: str):
    with open(path, newline="") as f:
        yield from csv.DictReader(f)


def aggregate_pbp(path: str, espn_abbrs: set[str]):
    season_off = defaultdict(lambda: defaultdict(float))
    season_def = defaultdict(lambda: defaultdict(float))
    season_st = defaultdict(lambda: defaultdict(float))
    week_off = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))
    week_def = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))
    week_st = defaultdict(lambda: defaultdict(lambda: defaultdict(float)))
    rz_trips = defaultdict(lambda: {"trips": set(), "td": set()})
    game = defaultdict(lambda: defaultdict(float))
    game_wp = defaultdict(list)
    game_plays = defaultdict(list)
    qb = defaultdict(lambda: defaultdict(float))
    unknown = set()
    scrimmage_types = {"pass", "run", "qb_kneel", "qb_spike", "qb_scramble"}
    st_types = {"punt", "kickoff", "field_goal", "extra_point"}
    rows = 0
    with open(path, newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if row.get("season_type") not in (None, "", "REG"):
                continue
            rows += 1
            week = int(float(row["week"])) if row.get("week") else None
            if not week:
                continue
            home = canon(row.get("home_team"))
            away = canon(row.get("away_team"))
            posteam = canon(row.get("posteam"))
            defteam = canon(row.get("defteam"))
            for a in (home, away, posteam, defteam):
                if a and a not in espn_abbrs:
                    unknown.add(a)
            play_type = (row.get("play_type") or "").lower()
            epa = fnum(row.get("epa"))
            success = fnum(row.get("success"))
            is_pass = fnum(row.get("pass")) == 1
            is_rush = fnum(row.get("rush")) == 1
            dropback = fnum(row.get("qb_dropback")) == 1
            scrimmage = is_pass or is_rush or play_type in {"pass", "run"}
            gid = (week, home, away)
            if epa is not None and posteam and play_type in st_types:
                season_st[posteam]["epa"] += epa
                season_st[posteam]["n"] += 1
                week_st[posteam][week]["epa"] += epa
                week_st[posteam][week]["n"] += 1
            if scrimmage and posteam and epa is not None:
                yards = fnum(row.get("yards_gained")) or 0
                for bucket, key in ((season_off, posteam),):
                    bucket[key]["epa"] += epa
                    bucket[key]["n"] += 1
                    if success is not None:
                        bucket[key]["success"] += success
                        bucket[key]["sn"] += 1
                    if is_pass:
                        bucket[key]["pass"] += 1
                    if is_rush:
                        bucket[key]["rush"] += 1
                    if fnum(row.get("shotgun")) == 1:
                        bucket[key]["shotgun"] += 1
                    if fnum(row.get("no_huddle")) == 1:
                        bucket[key]["no_huddle"] += 1
                    if yards >= 20:
                        bucket[key]["explosive"] += 1
                if defteam:
                    season_def[defteam]["epa"] += epa
                    season_def[defteam]["n"] += 1
                    if success is not None:
                        season_def[defteam]["success"] += success
                    if yards >= 20:
                        season_def[defteam]["explosive"] += 1
                    if fnum(row.get("sack")) == 1:
                        season_def[defteam]["sacks"] += 1
                    if fnum(row.get("qb_hit")) == 1:
                        season_def[defteam]["qb_hits"] += 1
                    if dropback:
                        season_def[defteam]["dropbacks_faced"] += 1
                week_off[posteam][week]["epa"] += epa
                week_off[posteam][week]["n"] += 1
                if defteam:
                    week_def[defteam][week]["epa"] += epa
                    week_def[defteam][week]["n"] += 1
                g = game[gid]
                side = "home" if posteam == home else "away" if posteam == away else None
                if side:
                    g[f"{side}_epa"] += epa
                    g[f"{side}_n"] += 1
                    if success is not None:
                        g[f"{side}_success"] += success
                    if is_pass:
                        g[f"{side}_pass"] += 1
                    if is_rush:
                        g[f"{side}_rush"] += 1
                    if yards >= 20:
                        g[f"{side}_expl"] += 1
                    down = fnum(row.get("down"))
                    ytg = fnum(row.get("ydstogo"))
                    td = (row.get("td_team") or "") == (row.get("posteam") or "")
                    converted = (ytg is not None and yards >= ytg) or td
                    if down == 3:
                        g[f"{side}_3rd"] += 1
                        if converted:
                            g[f"{side}_3rd_conv"] += 1
                    if down == 4:
                        g[f"{side}_4th"] += 1
                        if converted:
                            g[f"{side}_4th_conv"] += 1
                    if fnum(row.get("sack")) == 1:
                        g[f"{side}_sacks_allowed"] += 1
                    if fnum(row.get("interception")) == 1 or fnum(row.get("fumble_lost")) == 1:
                        g[f"{side}_to"] += 1
                # red zone trips
                yl = fnum(row.get("yardline_100"))
                drive = row.get("fixed_drive") or row.get("drive")
                if yl is not None and yl <= 20 and drive and posteam and scrimmage:
                    trip = (posteam, row.get("game_id"), drive)
                    rz_trips[posteam]["trips"].add(trip)
                    if td:
                        rz_trips[posteam]["td"].add(trip)
            # QB dropbacks — not a blitz split (that column is absent)
            if dropback and row.get("passer_player_name"):
                name = row["passer_player_name"]
                pid = row.get("passer_player_id") or name
                key = f"{pid}|{posteam or ''}"
                q = qb[key]
                q["name"] = name
                q["team"] = posteam or ""
                q["dropbacks"] += 1
                if epa is not None:
                    q["epa"] += epa
                    q["epa_n"] += 1
                if fnum(row.get("complete_pass")) == 1:
                    q["comp"] += 1
                    q["att"] += 1
                elif fnum(row.get("incomplete_pass")) == 1 or fnum(row.get("interception")) == 1:
                    q["att"] += 1
                if fnum(row.get("sack")) == 1:
                    q["sacks"] += 1
                if fnum(row.get("interception")) == 1:
                    q["ints"] += 1
            wp = fnum(row.get("home_wp"))
            if wp is not None:
                game_wp[gid].append(wp)
            wpa = fnum(row.get("wpa"))
            desc = (row.get("desc") or "").strip()
            if wpa is not None and desc and abs(wpa) >= 0.04 and scrimmage:
                game_plays[gid].append({
                    "wpa": round(wpa, 3),
                    "text": desc[:220],
                    "q": row.get("qtr"),
                    "time": row.get("time"),
                    "team": posteam,
                    "down": row.get("down"),
                })
    print(f"  pbp scrimmage rows scanned (reg season rows visited): {rows}; unknown abbr {sorted(unknown)}")
    if unknown:
        warnings.append("nflverse abbreviations not in ESPN standings: " + ", ".join(sorted(unknown)))
    return {
        "off": season_off, "deff": season_def, "st": season_st,
        "week_off": week_off, "week_def": week_def, "week_st": week_st,
        "rz": rz_trips, "game": game, "wp": game_wp, "plays": game_plays, "qb": qb,
    }


def rate(num, den):
    if not den:
        return None
    return round(num / den, 4)


def build_metrics(agg, teams: list[str]):
    rows = {}
    feat = []
    order = []
    for t in teams:
        off = agg["off"][t]
        de = agg["deff"][t]
        st = agg["st"][t]
        n = off["n"]
        row = {
            "plays": int(n),
            "offEpa": rate(off["epa"], n),
            "successOff": rate(off["success"], off["sn"] or n),
            "passRate": rate(off["pass"], (off["pass"] + off["rush"])) ,
            "shotgunRate": rate(off["shotgun"], n),
            "noHuddleRate": rate(off["no_huddle"], n),
            "explosiveRate": rate(off["explosive"], n),
            "defEpaAllowed": rate(de["epa"], de["n"]),
            "successDefAllowed": rate(de["success"], de["n"]),
            "explosiveAllowed": rate(de["explosive"], de["n"]),
            "sackRateAllowed": rate(de["sacks"], de["dropbacks_faced"]),
            "qbHitRateAllowed": rate(de["qb_hits"], de["dropbacks_faced"]),
            "pressureRate": None,
            "stEpa": rate(st["epa"], st["n"]),
            "stPlays": int(st["n"]),
            "rzTrips": len(agg["rz"][t]["trips"]),
            "rzTds": len(agg["rz"][t]["td"]),
            "rzTdRate": rate(len(agg["rz"][t]["td"]), len(agg["rz"][t]["trips"])),
        }
        rows[t] = row
        if row["passRate"] is not None and row["shotgunRate"] is not None and row["noHuddleRate"] is not None and n >= 100:
            feat.append([row["passRate"], row["shotgunRate"], row["noHuddleRate"]])
            order.append(t)
    labels = {}
    clusters = []
    if len(feat) >= 8:
        X = np.array(feat, dtype=float)
        mu = X.mean(0)
        sd = X.std(0)
        sd[sd == 0] = 1
        Z = (X - mu) / sd
        k = 4
        rng = np.random.default_rng(7)
        cents = Z[rng.choice(len(Z), k, replace=False)].copy()
        lab = np.zeros(len(Z), dtype=int)
        for _ in range(40):
            d = ((Z[:, None, :] - cents[None, :, :]) ** 2).sum(2)
            lab = d.argmin(1)
            for j in range(k):
                mask = lab == j
                if mask.any():
                    cents[j] = Z[mask].mean(0)
        # order clusters by pass rate
        raw_cent = cents * sd + mu
        order_c = list(np.argsort(raw_cent[:, 0]))
        remap = {int(old): i for i, old in enumerate(order_c)}
        for i, t in enumerate(order):
            labels[t] = int(remap[int(lab[i])])
            rows[t]["cluster"] = labels[t]
        for new_id, old in enumerate(order_c):
            members = [order[i] for i in range(len(order)) if int(lab[i]) == int(old)]
            c = raw_cent[old]
            clusters.append({
                "id": new_id,
                "teams": members,
                "passRate": round(float(c[0]), 3),
                "shotgunRate": round(float(c[1]), 3),
                "noHuddleRate": round(float(c[2]), 3),
                "label": f"Pass {c[0]*100:.0f}% · shotgun {c[1]*100:.0f}% · no-huddle {c[2]*100:.0f}%",
            })
    # weekly cumulative
    weeks = list(range(1, 19))
    weekly = {t: [] for t in teams}
    cum = {t: {"oe": 0, "on": 0, "de": 0, "dn": 0, "se": 0, "sn": 0} for t in teams}
    for w in weeks:
        snap = {}
        active = False
        for t in teams:
            o = agg["week_off"][t][w]
            d = agg["week_def"][t][w]
            s = agg["week_st"][t][w]
            if o["n"] or d["n"] or s["n"]:
                active = True
                cum[t]["oe"] += o["epa"]; cum[t]["on"] += o["n"]
                cum[t]["de"] += d["epa"]; cum[t]["dn"] += d["n"]
                cum[t]["se"] += s["epa"]; cum[t]["sn"] += s["n"]
            if cum[t]["on"] > 0:
                off = cum[t]["oe"] / cum[t]["on"]
                deff = cum[t]["de"] / cum[t]["dn"] if cum[t]["dn"] else None
                st = cum[t]["se"] / cum[t]["sn"] if cum[t]["sn"] else 0
                comp = None if deff is None else (5 * off + 4 * (-deff) + 1 * st) / 10
                snap[t] = {"week": w, "offEpa": round(off, 4), "defEpaAllowed": None if deff is None else round(deff, 4), "stEpa": round(st, 4) if cum[t]["sn"] else None, "composite": None if comp is None else round(comp, 4)}
        if not active:
            continue
        ranked = sorted((v["composite"], t) for t, v in snap.items() if v["composite"] is not None)
        rank = {t: i + 1 for i, (_, t) in enumerate(sorted(ranked, reverse=True))}
        for t, v in snap.items():
            v["rank"] = rank.get(t)
            weekly[t].append(v)
    # season ranks
    def rank_by(key, reverse=True, transform=None):
        vals = []
        for t, row in rows.items():
            v = row.get(key)
            if v is None:
                continue
            vals.append((transform(v) if transform else v, t))
        vals.sort(reverse=reverse)
        return {t: i + 1 for i, (_, t) in enumerate(vals)}
    r_off = rank_by("offEpa")
    r_def = rank_by("defEpaAllowed", reverse=False)  # lower EPA allowed is better
    r_st = rank_by("stEpa")
    r_expl = rank_by("explosiveRate")
    composites = {}
    for t, row in rows.items():
        if row["offEpa"] is None or row["defEpaAllowed"] is None:
            continue
        composites[t] = (5 * row["offEpa"] + 4 * (-row["defEpaAllowed"]) + 1 * (row["stEpa"] or 0)) / 10
        row["composite"] = round(composites[t], 4)
    r_comp = {t: i + 1 for i, (t, _) in enumerate(sorted(composites.items(), key=lambda kv: -kv[1]))}
    for t, row in rows.items():
        row["ranks"] = {"composite": r_comp.get(t), "off": r_off.get(t), "def": r_def.get(t), "st": r_st.get(t), "explosive": r_expl.get(t)}
        row["weekly"] = weekly[t]
        row["cluster"] = row.get("cluster")
    return rows, clusters


def build_players(path: str):
    by = defaultdict(list)
    meta = {}
    with open(path, newline="") as f:
        for row in csv.DictReader(f):
            if row.get("season_type") not in (None, "", "REG"):
                continue
            team = canon(row.get("team"))
            if not team:
                continue
            pid = row.get("player_id")
            week = int(float(row["week"])) if row.get("week") else None
            if not pid or not week:
                continue
            meta[pid] = {
                "id": pid,
                "name": row.get("player_display_name") or row.get("player_name"),
                "position": row.get("position"),
                "team": team,
                "headshot": row.get("headshot_url") or None,
            }
            py = fnum(row.get("passing_yards")) or 0
            ry = fnum(row.get("rushing_yards")) or 0
            recy = fnum(row.get("receiving_yards")) or 0
            epa = (fnum(row.get("passing_epa")) or 0) + (fnum(row.get("rushing_epa")) or 0) + (fnum(row.get("receiving_epa")) or 0)
            by[pid].append({
                "week": week,
                "opp": canon(row.get("opponent_team")),
                "passYd": fnum(row.get("passing_yards")),
                "passTd": fnum(row.get("passing_tds")),
                "ints": fnum(row.get("passing_interceptions")),
                "att": fnum(row.get("attempts")),
                "cmp": fnum(row.get("completions")),
                "cpoe": fnum(row.get("passing_cpoe")),
                "passEpa": fnum(row.get("passing_epa")),
                "rushYd": fnum(row.get("rushing_yards")),
                "rushTd": fnum(row.get("rushing_tds")),
                "rec": fnum(row.get("receptions")),
                "tgt": fnum(row.get("targets")),
                "recYd": fnum(row.get("receiving_yards")),
                "recTd": fnum(row.get("receiving_tds")),
                "sacks": fnum(row.get("def_sacks")),
                "defInt": fnum(row.get("def_interceptions")),
                "tackles": fnum(row.get("def_tackles_solo")),
                "qbHits": fnum(row.get("def_qb_hits")),
                "scrimmageYd": py + ry + recy,
                "epa": epa,
            })
    def avg(games, key):
        vals = [g[key] for g in games if g.get(key) is not None]
        if not vals:
            return None
        return round(sum(vals) / len(vals), 2)
    out_by_team = defaultdict(list)
    for pid, games in by.items():
        games.sort(key=lambda g: g["week"])
        m = meta[pid]
        touches = sum((g.get("att") or 0) + (g.get("tgt") or 0) + (g.get("rushYd") and 1 or 0) + (g.get("tackles") or 0) + (g.get("sacks") or 0) for g in games)
        if touches < 8 and (m["position"] not in {"QB"}):
            continue
        season_games = games
        windows = {}
        for n, label in ((1, "l1"), (3, "l3"), (5, "l5")):
            if len(season_games) < n:
                windows[label] = None
                continue
            sl = season_games[-n:]
            windows[label] = {
                "games": n,
                "fromWeek": sl[0]["week"],
                "toWeek": sl[-1]["week"],
                "passYd": avg(sl, "passYd"),
                "passTd": avg(sl, "passTd"),
                "ints": avg(sl, "ints"),
                "cpoe": avg(sl, "cpoe"),
                "passEpa": avg(sl, "passEpa"),
                "rushYd": avg(sl, "rushYd"),
                "recYd": avg(sl, "recYd"),
                "rec": avg(sl, "rec"),
                "scrimmageYd": avg(sl, "scrimmageYd"),
                "epa": avg(sl, "epa"),
                "sacks": avg(sl, "sacks"),
                "tackles": avg(sl, "tackles"),
            }
        season = {
            "games": len(season_games),
            "passYd": round(sum(g.get("passYd") or 0 for g in season_games), 1),
            "passTd": round(sum(g.get("passTd") or 0 for g in season_games), 1),
            "ints": round(sum(g.get("ints") or 0 for g in season_games), 1),
            "scrimmageYd": round(sum(g.get("scrimmageYd") or 0 for g in season_games), 1),
            "epa": round(sum(g.get("epa") or 0 for g in season_games), 2),
            "epaPerGame": avg(season_games, "epa"),
            "ydPerGame": avg(season_games, "scrimmageYd"),
            "sacks": round(sum(g.get("sacks") or 0 for g in season_games), 1),
            "cpoe": avg([g for g in season_games if g.get("cpoe") is not None], "cpoe"),
        }
        trend = None
        if windows["l3"] and season["ydPerGame"] is not None and windows["l3"]["scrimmageYd"] is not None:
            trend = round(windows["l3"]["scrimmageYd"] - season["ydPerGame"], 1)
        out_by_team[m["team"]].append({
            **m,
            "season": season,
            "windows": windows,
            "trendYds": trend,
            "log": [{"week": g["week"], "opp": g["opp"], "yd": round(g["scrimmageYd"], 1), "epa": round(g["epa"], 2)} for g in season_games],
        })
    trimmed = {}
    for team, players in out_by_team.items():
        players.sort(key=lambda p: -(p["season"]["epa"] or 0))
        trimmed[team] = players[:12]
    return trimmed


def fetch_summaries(games: list[dict]):
    want = [g for g in games if g["completed"] and g["season"] == SEASON]
    out = {}
    def one(g):
        url = f"https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event={g['id']}"
        try:
            sm = get_json(url, timeout=40)
        except Exception as e:
            return g["id"], None, str(e)
        teams = {}
        for t in (sm.get("boxscore") or {}).get("teams") or []:
            abbr = canon(t.get("team", {}).get("abbreviation"))
            stats = {}
            for s in t.get("statistics") or []:
                stats[s.get("name")] = s.get("displayValue")
            teams[abbr] = stats
        passers = {}
        for side in (sm.get("boxscore") or {}).get("players") or []:
            abbr = canon(side.get("team", {}).get("abbreviation"))
            for grp in side.get("statistics") or []:
                if grp.get("name") == "passing" and grp.get("athletes"):
                    passers[abbr] = grp["athletes"][0].get("athlete", {}).get("displayName")
                    break
        wp = []
        for p in sm.get("winprobability") or []:
            v = fnum(p.get("homeWinPercentage"))
            if v is not None:
                wp.append(round(v, 3))
        if len(wp) > 48:
            wp = [wp[int(i * (len(wp) - 1) / 47)] for i in range(48)]
        scoring = []
        for p in sm.get("scoringPlays") or []:
            scoring.append({
                "text": p.get("text"),
                "q": (p.get("period") or {}).get("number"),
                "clock": (p.get("clock") or {}).get("displayValue"),
                "homeScore": p.get("homeScore"),
                "awayScore": p.get("awayScore"),
                "team": canon((p.get("team") or {}).get("abbreviation")),
            })
        pc = (sm.get("pickcenter") or [None])[0] or {}
        return g["id"], {
            "box": teams, "passers": passers, "winProb": wp, "scoring": scoring,
            "line": {
                "details": pc.get("details"),
                "total": pc.get("overUnder"),
                "book": (pc.get("provider") or {}).get("name"),
                "mlHome": (pc.get("homeTeamOdds") or {}).get("moneyLine"),
                "mlAway": (pc.get("awayTeamOdds") or {}).get("moneyLine"),
            },
        }, None
    fails = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(one, g) for g in want]
        done = 0
        for fut in as_completed(futs):
            eid, payload, err = fut.result()
            done += 1
            if payload:
                out[eid] = payload
            else:
                fails += 1
            if done % 25 == 0:
                print(f"  summaries {done}/{len(want)}")
    note_source("ESPN game summaries", "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary", True, f"{len(out)} ok, {fails} failed")
    if fails:
        warnings.append(f"{fails} ESPN game summaries failed")
    return out


def downsample(seq, n=48):
    if len(seq) <= n:
        return [round(x, 3) for x in seq]
    return [round(seq[int(i * (len(seq) - 1) / (n - 1))], 3) for i in range(n)]


def merge_digests(games, summaries, agg):
    digests = {}
    for g in games:
        if not g["completed"] or g["season"] != SEASON:
            continue
        key = (g["week"], g["home"], g["away"])
        pbp = agg["game"].get(key) or {}
        sm = summaries.get(g["id"]) or {}
        def side(which, abbr):
            n = pbp.get(f"{which}_n") or 0
            box = (sm.get("box") or {}).get(abbr) or {}
            return {
                "epaPerPlay": rate(pbp.get(f"{which}_epa") or 0, n) if n else None,
                "successRate": rate(pbp.get(f"{which}_success") or 0, n) if n else None,
                "plays": int(n) if n else None,
                "passPlays": int(pbp.get(f"{which}_pass") or 0) if n else None,
                "rushPlays": int(pbp.get(f"{which}_rush") or 0) if n else None,
                "explosive": int(pbp.get(f"{which}_expl") or 0) if n else None,
                "thirdDown": f"{int(pbp.get(f'{which}_3rd_conv') or 0)}-{int(pbp.get(f'{which}_3rd') or 0)}" if pbp.get(f"{which}_3rd") else None,
                "fourthDown": f"{int(pbp.get(f'{which}_4th_conv') or 0)}-{int(pbp.get(f'{which}_4th') or 0)}" if pbp.get(f"{which}_4th") else None,
                "sacksAllowed": int(pbp.get(f"{which}_sacks_allowed") or 0) if n else None,
                "turnovers": int(pbp.get(f"{which}_to") or 0) if n else None,
                "espn": {k: box.get(k) for k in (
                    "totalYards", "yardsPerPlay", "thirdDownEff", "fourthDownEff", "totalOffensivePlays",
                    "possessionTime", "sacksYardsLost", "turnovers", "redZoneAttempts", "netPassingYards",
                    "rushingYards", "rushingAttempts", "completionAttempts", "interceptions"
                ) if box.get(k) is not None},
            }
        wp = sm.get("winProb") or downsample(agg["wp"].get(key) or [])
        plays = sorted(agg["plays"].get(key) or [], key=lambda p: -abs(p["wpa"]))[:6]
        plays = sorted(plays, key=lambda p: (int(float(p["q"])) if p.get("q") else 0, p.get("time") or ""))
        digests[g["id"]] = {
            "id": g["id"],
            "week": g["week"],
            "home": g["home"],
            "away": g["away"],
            "homeScore": g["homeScore"],
            "awayScore": g["awayScore"],
            "date": g["date"],
            "lineHome": g["lineHome"],
            "total": g["total"],
            "teams": {g["home"]: side("home", g["home"]), g["away"]: side("away", g["away"])},
            "passers": sm.get("passers") or {},
            "winProb": wp,
            "scoring": sm.get("scoring") or [],
            "keyPlays": plays,
        }
    return digests


def build_qb(agg):
    rows = []
    for key, q in agg["qb"].items():
        if q["dropbacks"] < 20:
            continue
        rows.append({
            "id": key.split("|")[0],
            "name": q["name"],
            "team": q["team"],
            "dropbacks": int(q["dropbacks"]),
            "epaPerDropback": rate(q["epa"], q["epa_n"]),
            "completionPct": rate(q["comp"], q["att"]),
            "sackRate": rate(q["sacks"], q["dropbacks"]),
            "ints": int(q["ints"]),
            "sacks": int(q["sacks"]),
        })
    rows.sort(key=lambda r: -(r["epaPerDropback"] or -99))
    return {
        "note": "Blitz splits, blitz counts, and coverage-shell splits are not in the 2026 nflverse play-by-play columns, so they are omitted.",
        "qbs": rows,
    }


def build_sim_state(teams_meta, games2026):
    results = json.load(open(os.path.join(FIX, "sim_results.json")))
    abbrs = sorted(t["abbr"] for t in teams_meta)
    ix = {a: i for i, a in enumerate(abbrs)}
    NT = len(abbrs)
    if NT != 32:
        warnings.append(f"expected 32 teams, found {NT}")
    w0 = [0.0] * (NT * NT)
    p0 = [0.0] * (NT * NT)
    gmat = [0.0] * (NT * NT)
    meta = {t["abbr"]: t for t in teams_meta}
    completed = [g for g in games2026 if g["completed"]]
    remaining_games = [g for g in games2026 if not g["completed"]]
    for g in completed:
        if g["home"] not in ix or g["away"] not in ix:
            continue
        if g["homeScore"] is None or g["awayScore"] is None:
            continue
        h, a = ix[g["home"]], ix[g["away"]]
        m = g["homeScore"] - g["awayScore"]
        gmat[h * NT + a] += 1
        gmat[a * NT + h] += 1
        p0[h * NT + a] += m
        p0[a * NT + h] -= m
        if m > 0:
            w0[h * NT + a] += 1
        elif m < 0:
            w0[a * NT + h] += 1
        else:
            w0[h * NT + a] += 0.5
            w0[a * NT + h] += 0.5
    rem_lookup = {}
    for rg in results["remaining_games"]:
        rem_lookup[(rg["week"], rg["away"], rg["home"])] = rg
    remaining = []
    for g in remaining_games:
        if g["home"] not in ix or g["away"] not in ix:
            continue
        h, a = ix[g["home"]], ix[g["away"]]
        gmat[h * NT + a] += 1
        gmat[a * NT + h] += 1
        src = rem_lookup.get((g["week"], g["away"], g["home"]))
        if not src:
            warnings.append(f"no model prob for wk{g['week']} {g['away']}@{g['home']}")
            p = 0.5
            source = "missing"
        else:
            p = src["p_home"]
            source = src["src"]
        remaining.append({
            "week": g["week"], "home": g["home"], "away": g["away"],
            "hi": h, "ai": a, "pHome": p, "src": source,
            "lineHome": g["lineHome"], "date": g["date"], "venue": g["venue"], "indoor": g["indoor"],
        })
    remaining.sort(key=lambda r: (r["week"], r["away"], r["home"]))
    ratings = []
    for a in abbrs:
        ratings.append(results["ratings_neutral_pts"].get(a))
    state = {
        "generatedFrom": results.get("generated"),
        "nReference": results.get("n_sims"),
        "teams": abbrs,
        "conf": [meta[a]["conf"] for a in abbrs],
        "div": [meta[a]["division"] for a in abbrs],
        "ratings": ratings,
        "w0": w0,
        "p0": p0,
        "g": gmat,
        "remaining": remaining,
        "params": results.get("params") or {"sigma": 13.2, "hfa": 1.5},
        "focus": "MIN",
        "limitations": [
            "Faithful port of sim/vikings_sim.py, including its documented approximations.",
            "The strength-of-schedule tiebreaker in that model treats a lower opponent winning percentage as better. NFL procedure does the opposite. Deep tiebreakers rarely decide a seed; the scenario tool keeps the original sign so it matches the published 200,000-sim run.",
            "Future ties are ignored. Key numbers are not modeled. Ratings do not update inside a simulation.",
        ],
    }
    return state


def fetch_weather(game):
    # Gillette / next game. Coordinates are the stadium, not a forecast.
    stadiums = {
        "Gillette Stadium": (42.0909, -71.2643, "America/New_York"),
        "U.S. Bank Stadium": (44.9736, -93.2575, "America/Chicago"),
    }
    if not game:
        return None
    if game.get("indoor") is True:
        return {"indoor": True, "venue": game.get("venue"), "note": "Venue is marked indoor by ESPN. No weather forecast is applied."}
    coords = stadiums.get(game.get("venue") or "")
    if not coords and game.get("home") == "NE":
        coords = stadiums["Gillette Stadium"]
    if not coords:
        warnings.append(f"no coordinates for venue {game.get('venue')}")
        return {"indoor": False, "venue": game.get("venue"), "forecast": None}
    lat, lon, tz = coords
    url = (
        "https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max"
        "&timezone=%s&forecast_days=7" % (lat, lon, tz.replace("/", "%2F"))
    )
    try:
        data = get_json(url)
    except Exception as e:
        warnings.append(f"open-meteo: {e}")
        note_source("Open-Meteo", url, False, str(e)[:140])
        return None
    note_source("Open-Meteo", "https://api.open-meteo.com/v1/forecast", True, game.get("venue") or "")
    daily = data.get("daily") or {}
    return {
        "indoor": False,
        "venue": game.get("venue"),
        "latitude": lat,
        "longitude": lon,
        "timezone": tz,
        "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "daily": daily,
        "espnWeather": game.get("weather"),
    }


def main():
    import urllib.parse  # used in fetch_polymarket via global? defined inside function uses urllib.parse — import at top failed?
    t0 = time.time()
    teams = fetch_standings()
    id_to_abbr = {t["id"]: t["abbr"] for t in teams}
    fpi = fetch_fpi(id_to_abbr)
    for t in teams:
        t["fpi"] = fpi.get(t["abbr"])
    print("scoreboards 2026")
    games = fetch_scoreboards(SEASON, save_raw=True)
    # copy week files to the names the python sim expects: sb_W.json
    for w in range(1, 19):
        src = os.path.join(SIMDATA, f"sb_{SEASON}_{w}.json")
        dst = os.path.join(SIMDATA, f"sb_{w}.json")
        if os.path.exists(src):
            with open(src, "rb") as f:
                raw = f.read()
            with open(dst, "wb") as f:
                f.write(raw)
    print("scoreboards history")
    history = []
    for season in (2024, 2025):
        try:
            history.extend(fetch_scoreboards(season, save_raw=False))
        except Exception as e:
            warnings.append(f"history {season}: {e}")
    injuries = fetch_injuries(id_to_abbr)
    # fix injury team abbr from team name if needed
    name_to = {t["name"]: t["abbr"] for t in teams}
    for inj in injuries:
        if inj["team"] not in name_to.values():
            inj["team"] = name_to.get(inj["teamName"]) or inj["team"]
    min_id = next((t["id"] for t in teams if t["abbr"] == "MIN"), None)
    news = fetch_news(min_id)
    markets = fetch_polymarket()
    print("nflverse files")
    team_week_url = "https://github.com/nflverse/nflverse-data/releases/download/stats_team/stats_team_week_2026.csv"
    player_url = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_2026.csv"
    pbp_url = "https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_2026.csv"
    try:
        download(team_week_url, os.path.join(RAW, "stats_team_week_2026.csv"))
        download(player_url, os.path.join(RAW, "stats_player_week_2026.csv"))
        download(pbp_url, os.path.join(RAW, "play_by_play_2026.csv"))
        note_source("nflverse", pbp_url, True, "pbp + weekly player and team stats")
    except Exception as e:
        warnings.append(f"nflverse download: {e}")
        note_source("nflverse", pbp_url, False, str(e)[:160])
        raise
    print("aggregating pbp")
    abbrs = {t["abbr"] for t in teams}
    agg = aggregate_pbp(os.path.join(RAW, "play_by_play_2026.csv"), abbrs)
    metrics, clusters = build_metrics(agg, [t["abbr"] for t in teams])
    # turnover margin from team week file
    to = defaultdict(lambda: {"for": 0.0, "against": 0.0})
    with open(os.path.join(RAW, "stats_team_week_2026.csv"), newline="") as f:
        for row in csv.DictReader(f):
            if row.get("season_type") not in (None, "", "REG"):
                continue
            team = canon(row.get("team"))
            if team not in abbrs:
                continue
            lost = (fnum(row.get("passing_interceptions")) or 0) + (fnum(row.get("rushing_fumbles_lost")) or 0) + (fnum(row.get("sack_fumbles_lost")) or 0) + (fnum(row.get("receiving_fumbles_lost")) or 0)
            gained = (fnum(row.get("def_interceptions")) or 0) + (fnum(row.get("fumble_recovery_opp")) or 0)
            to[team]["against"] += lost
            to[team]["for"] += gained
    for t, row in metrics.items():
        row["takeaways"] = int(to[t]["for"])
        row["giveaways"] = int(to[t]["against"])
        row["turnoverMargin"] = int(to[t]["for"] - to[t]["against"])
    players = build_players(os.path.join(RAW, "stats_player_week_2026.csv"))
    print("summaries")
    summaries = fetch_summaries(games)
    for g in games:
        line = (summaries.get(g["id"]) or {}).get("line") or {}
        if g["completed"] and line.get("details"):
            parsed = parse_home_line(line.get("details"), g["home"], g["away"])
            if parsed is not None:
                g["lineHome"] = parsed
                g["lineDetail"] = line.get("details")
            if line.get("total") is not None:
                g["total"] = fnum(line.get("total"))
            if line.get("book"):
                g["book"] = line.get("book")
            if line.get("mlHome") is not None:
                g["mlHome"] = str(line.get("mlHome"))
            if line.get("mlAway") is not None:
                g["mlAway"] = str(line.get("mlAway"))
    digests = merge_digests(games, summaries, agg)
    qbs = build_qb(agg)
    sim_state = build_sim_state(teams, games)
    next_game = next((g for g in games if (g["home"] == "MIN" or g["away"] == "MIN") and not g["completed"]), None)
    weather = fetch_weather(next_game)
    payload_teams = []
    for t in teams:
        payload_teams.append(t)
    meta = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "season": SEASON,
        "sources": sources,
        "warnings": warnings,
        "unavailable": [
            "Blitz rate and blitz counts (not a column in nflverse play_by_play_2026).",
            "Coverage shell (no defense_coverage_type column in that file).",
            "Motion rate (no motion indicator; shotgun and no-huddle are the tendency features that do exist).",
            "True pressure rate (qb_hit and sack are stored separately and are not relabeled as pressure).",
            "Multi-book lines, unless ODDS_API_KEY is later set on the server. ESPN scoreboard odds are DraftKings in this pull.",
            "Week-by-week ESPN FPI history (the power index endpoint is a current snapshot).",
        ],
    }
    def dump(name, obj):
        path = os.path.join(FIX, name)
        with open(path, "w") as f:
            json.dump(obj, f, separators=(",", ":"))
        print(f"wrote {name} {os.path.getsize(path)/1024:.0f} KB")
    dump("meta.json", meta)
    dump("teams.json", payload_teams)
    dump("games.json", games)
    dump("history.json", history)
    dump("injuries.json", injuries)
    dump("news.json", news)
    dump("polymarket.json", markets)
    dump("team_metrics.json", {"method": "nflverse play_by_play_2026 regular season. Offensive EPA/play and success rate use scrimmage plays (pass or rush flag). Defensive figures are the same plays from the defense's side. Special-teams EPA/play uses punt, kickoff, field goal, and extra point plays. Composite = (5*off EPA + 4*(-EPA allowed) + 1*ST EPA) / 10. Clusters are k-means (k=4) on z-scored pass rate, shotgun rate, and no-huddle rate. Motion, blitz, and coverage were not available.", "features": ["passRate", "shotgunRate", "noHuddleRate"], "clusters": clusters, "teams": metrics})
    dump("players.json", players)
    dump("digests.json", digests)
    dump("qbs.json", qbs)
    dump("sim_state.json", sim_state)
    dump("weather_next.json", weather)
    print(f"done in {time.time()-t0:.0f}s; warnings {len(warnings)}")
    mins = [t for t in teams if t["abbr"] == "MIN"]
    print("MIN", mins[0]["record"] if mins else None, "seed", mins[0]["seed"] if mins else None)
    print("games", len(games), "completed", sum(1 for g in games if g["completed"]), "remaining model", len(sim_state["remaining"]))


if __name__ == "__main__":
    import urllib.parse
    main()

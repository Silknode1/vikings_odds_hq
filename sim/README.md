# Vikings home-playoff-game simulator

Monte Carlo of the rest of the 2026 NFL regular season + NFC playoffs. Output: P(Vikings host a Wild Card /
Divisional / NFC Championship game), seeds, P(win NFC), swing games.

## Rerun (weekly, or after lines post)
    cd /workspace/vikings-odds/sim
    python3 vikings_sim.py --refresh -n 200000        # re-fetch ESPN data and simulate (~20 s)
    python3 vikings_sim.py -n 200000                  # re-use cached data/
    python3 vikings_sim.py --refresh --fpi-only       # sensitivity: ignore posted lines, FPI ratings only
Writes `latest_results.json` and a dated copy `results_YYYY-MM-DD.json` (keep these to chart week-over-week change).
Completed games are picked up automatically (ESPN status "completed"), so reruns need no manual input.
Manual lines (e.g., Week 16-18 lines from another book): put `data/manual_lines.json`:
    [{"away":"WSH","home":"MIN","spread":-6.5,"ml_home":-300,"ml_away":250}]   # spread = home line (negative = home favoured); ml_* optional
Needs python3 + numpy only.

## Data sources (public ESPN endpoints, all fetched by `--refresh`)
- Results/schedule/DraftKings lines: https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=N&dates=2026
- Division/conference membership + check of our W-L-T: https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026&level=3
- ESPN FPI (rating prior): https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/powerindex
Every run re-derives all 32 teams' W-L-T from the game results and checks them against ESPN's standings (prints "none" if all match).
Seeding code is also verified to reproduce ESPN's current NFC seeds (SF, CHI, NYG, CAR, DET, MIN, GB).
`sb14.json`/`standings.json` in this folder are stray first-fetch copies; the script uses `data/`.

## Method
1. Win probability per remaining game: de-vigged DraftKings moneyline if posted (2 games), else posted spread -> Normal(sigma=13.2),
   else (weeks 16-18, no lines yet) team ratings.
2. Ratings (neutral-field points): ridge fit that starts from ESPN FPI (prior sd 3.5) and is pulled toward the posted Week 14-15 spreads
   (market noise sd 2.5, HFA 1.5). Used for games w/o lines and for all playoff games (higher seed hosts; HFA 1.5; Super Bowl not modelled).
3. Each season sim draws a margin per game ~ N(mu, 13.2) with mu chosen to match the game's win prob (so winners and point differentials are coherent).
4. NFL tiebreakers: division (H2H, div record, common games min 4, conf record, SOV, SOS, then net points all games as a proxy for the
   deep point-based steps, then coin flip); wild-card/seeding (H2H sweep, conf record, common games, SOV, SOS, net points proxy, coin);
   multi-team ties reduce and restart; one team per division in wild-card ties. Division winners seeded 1-4, 3 wild cards 5-7.
5. Playoffs: 2v7, 3v6, 4v5, 1 bye; reseed after WC; higher seed hosts every round.
6. Swing games: results of every remaining game are stored per sim; metrics are conditional averages given each result.
Defaults: 200,000 sims. MC standard error on a 30% probability ~0.1 pt; two seeds differ by <0.5 pt.

## Limitations
No injuries/QB news or rest decisions (ratings only know them through posted Week 14-15 lines). Weeks 16-18 have no lines yet, so those
use ratings (re-run when lines post). Ties in future games ignored. Deep tiebreakers approximated. Ratings are constant (no in-season updating
within the sim). Spread->win-prob uses a Normal; key numbers (3, 7) not modelled.

## Added Dec 8 (evening): Super Bowl odds, #1-seed paths, dashboard Page
New outputs in `latest_results.json`: `vikings.by_seed` (per final seed: host odds by round, reach/win NFC, reach/win Super Bowl; bracket re-simulated ~40k times per seed so
the rare #1 seed is not starved), `vikings.p_win_super_bowl`, `afc_champion_probs`, `game_conditionals` (all 79 games: P(host)/P(div)/P(#1)/P(win NFC) for each result),
`seed1_requirements` (Vikings final wins x SF losses table). The AFC is now simulated too (same seeding code); the Super Bowl is a neutral-site game by ratings.

### Dashboard Page ("Vikings: Bye vs. Division")
Canvas id aead2b3b-d390-4914-a9a1-cd6ab2c3fe51. Data lives on ONE line in the page source: `const DATA = {...};`.
Weekly refresh:
  1. `python3 vikings_sim.py --refresh -n 200000`
  2. `python3 make_page_data.py`  (writes page_data.json, same shape as DATA)
  3. ReadCanvas the page, EditCanvas replacing the `const DATA = {...};` line with `const DATA = <contents of page_data.json>;`
Page copy that mentions specific numbers/teams (SF "win out" steps, 35-10 H2H note) is generated from DATA where possible; re-read it if the schedule changes (e.g. after Week 15).
Routine page-data slots (SetPageData) were not used: they require an existing webhook-triggered routine, and none exists yet.

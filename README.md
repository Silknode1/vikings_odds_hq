# Skol Ledger

A Minnesota Vikings odds and playoff desk for the 2026 season. The glass UI is the front of a Monte Carlo that already exists: the Dec 8, 2026 run of 200,000 seasons is the headline, and the same engine runs in the browser when you lock a result.

It is not affiliated with the Minnesota Vikings, the NFL, ESPN, or any sportsbook.

## What you can open

| Page | Path | What it is |
| --- | --- | --- |
| Desk | `/` | Seed odds, bye value, final-record paths, the Detroit/Chicago grid, rooting guide |
| What If Machine | `/what-if` | Lock wins and losses, force a seed, rerun 20,000 seasons |
| The Board | `/odds` | ESPN/DraftKings lines, model fair prices, open Polymarket markets |
| The League | `/teams` | All 32 clubs |
| Club | `/teams/min` | Record, ATS, injuries, EPA profile, quarterbacks, head-to-head |
| Game | `/teams/min/games/[id]` | One game’s efficiency, win probability, scoring |
| Scouting | `/scouting` | What the Thursday night game asks of the offense and the defense |
| The Wire | `/news` | Vikings articles, plus X posts once they are ingested |
| Explainers | `/explain` | Longer notes for the heavier stats |

Every dotted number is a `<Stat>`. Hover on a desktop, tap on a phone. The note says what the number means, why it matters, how it is computed, and links out to ESPN, Pro-Football-Reference, Polymarket, or the game page.

## How the numbers are chosen

The desk does not invent a missing stat. If a feed did not have it, the tile is hidden or the cell says so.

- Headline playoff odds are the attached 200,000-sim run (`data/fixtures/sim_results.json`, `page_data.json`), as of Dec 8, 2026, 6:40 PM CT.
- Current lines on The Board are the ESPN scoreboard odds from the later public pull (DraftKings in that pull). They can differ from the Dec 8 model. Both are labeled.
- NFC club odds on team pages are that 200,000-sim run. AFC club odds are a 20,000-sim refresh of the same model (`sim_refresh.json`).
- “Win a playoff game” and per-team home-game odds are stored for the Vikings rounds only. Other clubs do not get an estimated version.
- EPA, success rate, explosive rate, red-zone touchdown rate, sack rate, and QB hit rate come from nflverse `play_by_play_2026`. The composite is `(5 * offensive EPA + 4 * negative EPA allowed + 1 * special-teams EPA) / 10`. It is not DVOA.
- ESPN FPI “offense / defense / special teams” figures are point-margin components, not per-play EPA. They are labeled that way.
- Blitz rate, coverage shell, motion, and a true pressure rate are not columns in that play-by-play file. They are not shown.
- Closing spreads for the ATS record come from ESPN game-summary pickcenter, not from a second sportsbook.

### The What If Machine

`lib/sim/engine.ts` is a port of `sim/vikings_sim.py`. It is bundled to `public/sim.worker.js` and runs 20,000 seasons in a worker, with a main-thread fallback. The address bar keeps the locks (`g` is one character per remaining game: `H`, `A`, or `.`) and an optional forced seed (`seed`).

A forced seed swaps Minnesota with whoever the season gave that seed. It does not rewrite the wins to justify it.

The strength-of-schedule tiebreaker keeps the original script’s inverted sign, on purpose, so a scenario with no locks lands next to the published run. The NFL’s real rule ranks the harder schedule higher. That difference is written on the tiebreaker explainer. Do not “fix” it if you want the browser to match the 200,000-sim desk.

### Default news ranking

`score = recency × (1 + 2.2 × hot)`

- `recency = 0.5 ^ (ageHours / 30)`
- `hot = 0.7 × importance + 0.3 × engagement`
- importance is Jev’s `alert_tier` / signal when a judgment exists for that Vikings item, otherwise a keyword score (injury language high, roster moves in the middle, everything else low)
- engagement is `min(1, log(1 + likes + 2×reposts + replies) / log(1 + 5000))`. Articles without counts contribute 0.
- A hot pin is `hot ≥ 0.55` and younger than 36 hours.

Newest is published time. Popular is raw engagement, then importance, then time.

### Scouting prose

If `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` is set, the scouting page asks that model to write two paragraphs from the facts already on the page and labels the result AI-generated. With no key, the same facts are filled into a template and labeled “Rule-based briefing.”

### Weather

Open-Meteo forecast when the date is inside about 16 days, otherwise the average of that calendar day from 2015–2024. Domes and retractable roofs are indoor and get no number. Playoff dates are projected from the last Week 18 kickoff on the ESPN calendar, then the usual Saturday spacing. The Super Bowl site is not in the feeds, so that round has no forecast.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` builds the simulator worker, then starts Next.js. With no Supabase env, every page reads `data/fixtures`. That is enough to click through the app.

Refresh the public pull (ESPN, nflverse, Polymarket, RSS, Open-Meteo):

```bash
python3 scripts/fetch_public_data.py
```

Rerun the full Python sim, including every AFC club, without the slow by-seed resample:

```bash
python3 sim/vikings_sim.py --no-by-seed -n 20000 --seed 2026 --out data/fixtures/sim_refresh.json
```

## Environment

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Existing project. Reads fall back to fixtures when this is missing or a table is empty. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public reads of `vikings_app` (the publishable key). |
| `SUPABASE_SERVICE_ROLE_KEY` | Writes, the seed script, and reading `public.news_items` / `public.jev_judgments`. |
| `CRON_SECRET` | `Authorization: Bearer …` on cron routes. Required in production. Open in local dev when unset. |
| `INGEST_SECRET` | Header `x-ingest-secret` on `POST /api/ingest/x`. |
| `X_BEARER_TOKEN` | Optional. The X cron searches the reporter list. Without it, posts only arrive through the ingest route. |
| `ODDS_API_KEY` | Optional. The Odds API adds more books. Without it, the board shows ESPN’s book only. |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Optional. Turns the scouting note into a labeled AI paragraph. |
| `OPENAI_MODEL` / `ANTHROPIC_MODEL` | Optional overrides. |

The app never writes to `public`. Existing fantasy tables are read-only, and only when the service role is present. If that read fails, the Wire keeps the fixture articles.

## Database

Migration: `supabase/migrations/20261209000000_vikings_app.sql`

It creates schema `vikings_app` and these tables: `documents`, `games`, `odds_snapshots`, `articles`, `x_posts`, `team_notes`, `sim_runs`. Row level security allows `select` for `anon` and `authenticated`. There is no insert policy for those roles. The service role bypasses RLS and is the only writer.

Apply it with the Supabase CLI against the existing project, or paste the file into the SQL editor. Then, in the dashboard:

**Project Settings → Data API → Exposed schemas → add `vikings_app`.**

The migration does not change that setting, and it does not touch `public`.

Seed the documents the app reads:

```bash
NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npm run seed
```

`scripts/seed.ts` upserts the fixture JSON. It does not delete rows.

When those env vars are set and `documents` has a row for a key (`teams`, `games`, `page_data`, …), the server reads that payload. Otherwise it reads the file in `data/fixtures`.

### X posts

`POST /api/ingest/x` with header `x-ingest-secret: $INGEST_SECRET` and a body:

```json
{
  "posts": [
    {
      "id": "123",
      "handle": "TomPelissero",
      "name": "Tom Pelissero",
      "text": "…",
      "createdAt": "2026-12-09T18:00:00Z",
      "url": "https://x.com/TomPelissero/status/123",
      "likes": 10,
      "reposts": 2,
      "replies": 1
    }
  ]
}
```

If `X_BEARER_TOKEN` is set, `GET /api/cron/x` searches recent posts from Adam Schefter, Ian Rapoport, Tom Pelissero, Kevin Seifert, Alec Lewis, the Vikings account, and the best-known handles for Ben Goessling, Andrew Krammer, and Chad Graff. A wrong handle returns nothing.

## Cron jobs

`vercel.json` schedules one run a day so a Hobby project accepts the file. Times are UTC, clustered in the early afternoon so they do not overlap.

| Path | What it fetches |
| --- | --- |
| `/api/cron/scores` | Current ESPN scoreboard. Upserts `games` and a week document. |
| `/api/cron/odds` | ESPN lines for Vikings games, open Polymarket prices, and The Odds API when `ODDS_API_KEY` is set. Inserts `odds_snapshots`. |
| `/api/cron/news` | ESPN team news plus Vikings.com, PFT, ESPN RSS, Zone Coverage. Upserts `articles`. |
| `/api/cron/injuries` | ESPN injury feed, stored as `documents.injuries_live`. It does not replace the processed fixture. |
| `/api/cron/x` | Recent X posts when `X_BEARER_TOKEN` is set. |
| `/api/cron/stats` | Current ESPN FPI snapshot. Play-by-play stays in `scripts/fetch_public_data.py`. |
| `/api/cron/simulate` | 4,000 sims of the checked-in state, stored in `sim_runs`. It does not overwrite the 200,000-sim desk. |

Vercel sends `Authorization: Bearer $CRON_SECRET` when that env var exists. Without a service role key, a cron still fetches and returns counts. It does not persist.

On a Pro plan you can tighten scores and odds toward game time. The file uses daily schedules so the first deploy is valid on Hobby.

## Deploy

The app is a Next.js App Router project.

1. Import the repo in Vercel.
2. Set the env vars above. `NEXT_PUBLIC_*` must be present at build time if you want the build to read Supabase. A build with neither key still succeeds on fixtures.
3. `npm run build` compiles `public/sim.worker.js` and then `next build`.
4. Apply the migration and expose `vikings_app` before expecting the crons to store anything.
5. Run `npm run seed` once from a machine that has the service role key.

## Layout of the code

- `app/` pages and route handlers
- `components/Stat.tsx` and `lib/stats/glossary.ts` for every explanation
- `lib/sim/engine.ts` the Monte Carlo
- `lib/data.ts` fixture or `vikings_app.documents`
- `lib/team-view.ts` the per-club math (ATS, Pythagorean wins, SOS, clusters)
- `scripts/fetch_public_data.py` the public-data pull
- `sim/vikings_sim.py` the original simulator
- `data/fixtures` committed JSON the app can run from
- `data/raw` and `sim/data` are gitignored

## Not in this build

- A second sportsbook, unless `ODDS_API_KEY` is added later
- Blitz, motion, coverage shell, and pressure rate
- Week-by-week FPI history
- Star Tribune (HTTP 429), NFL.com RSS (not valid XML), and the Zone Coverage Vikings category (404) on the pull that built the fixture
- An official Super Bowl stadium
- Jev importance, until `SUPABASE_SERVICE_ROLE_KEY` can read `public.jev_judgments`
- X posts, until the ingest route or the bearer token is used
- Rows in Supabase, until the migration is applied and `npm run seed` has run
- “Win a playoff game” for clubs other than the Vikings round table in the 200,000-sim file

Context7’s documentation quota was exceeded while this was built, so Next.js, Framer Motion, and Supabase client usage follows the APIs those packages already expose in this repo rather than a fresh docs lookup.

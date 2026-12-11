import { espnTeam, pfrTeam } from "@/lib/teams";

export type GlossaryEntry = {
  id: string;
  title: string;
  plain: string;
  why: string;
  how: string;
  heavy?: boolean;
};

export const GLOSSARY: Record<string, GlossaryEntry> = {
  record: {
    id: "record",
    title: "Record",
    plain: "Wins, losses, and ties so far this regular season.",
    why: "It is the first thing the standings sort on, before any tiebreaker.",
    how: "Taken from ESPN’s 2026 standings. A tie counts as half a win in winning percentage.",
  },
  seed: {
    id: "seed",
    title: "Playoff seed",
    plain: "Where ESPN currently ranks this team inside its conference, 1 through 16.",
    why: "Seeds 1–7 are in the playoffs today. The 1 seed gets the bye. Seeds 5–7 are wild cards.",
    how: "ESPN’s playoffSeed field on the division standings. It already applies the NFL’s current tiebreakers to games that have been played.",
  },
  streak: {
    id: "streak",
    title: "Streak",
    plain: "How many games in a row this team has won or lost.",
    why: "A long streak is a description of recent results, not a prediction. The model does not add a hot-hand bonus.",
    how: "ESPN’s streak field, such as W2 or L1.",
  },
  clincher: {
    id: "clincher",
    title: "Clincher flag",
    plain: "ESPN’s one-letter mark for a team that has clinched or been eliminated.",
    why: "It tells you whether a remaining game still matters for the postseason.",
    how: "Common marks: x clinched a playoff spot, y clinched the division, z clinched the bye, e eliminated. An empty flag means nothing is clinched yet.",
  },
  "point-diff": {
    id: "point-diff",
    title: "Point differential",
    plain: "Points scored minus points allowed.",
    why: "It is a better strength clue than wins alone, and it is a late NFL tiebreaker.",
    how: "ESPN pointsFor minus pointsAgainst for the regular season.",
  },
  pythagorean: {
    id: "pythagorean",
    title: "Pythagorean wins",
    plain: "How many games a team “should” have won based only on points scored and allowed.",
    why: "Teams that have won more than this number have been a bit lucky. Teams under it have been a bit unlucky. It is a check on the record, not a forecast.",
    how: "Games × (points for ^ 2.37) / (points for ^ 2.37 + points against ^ 2.37). The 2.37 exponent is the usual football fit. Luck index = actual wins (ties as half) minus this number.",
    heavy: true,
  },
  "close-game": {
    id: "close-game",
    title: "One-score games",
    plain: "Games decided by 8 points or fewer, counting ties.",
    why: "A team that lives in close games can swing several wins on a bounce. Eight points is one score: a touchdown plus a two-point try, or a touchdown and a field goal.",
    how: "Counted from final scores in the ESPN scoreboard. Margin = absolute difference of the two scores.",
  },
  ats: {
    id: "ats",
    title: "Against the spread",
    plain: "Whether the team beat the closing point spread, not just the opponent.",
    why: "A favorite can win the game and still lose the bet. That is the cover.",
    how: "Closing line from the ESPN game summary (DraftKings via ESPN). Home line is negative when the home team is favored. A team covers when its margin plus its own line is greater than zero. A zero result is a push and is not a win or a loss. Record is covers–fails–pushes.",
    heavy: true,
  },
  ou: {
    id: "ou",
    title: "Over / under",
    plain: "Whether the two teams combined for more points than the posted total.",
    why: "The total is the market’s guess at the pace of the game. A team’s over record says something about how games involving them have played, not about who won.",
    how: "Closing total from the ESPN summary. Over if points scored by both teams exceed the total, under if they fall short, push if equal.",
  },
  "spread-decisive": {
    id: "spread-decisive",
    title: "Spread decided it",
    plain: "The straight-up winner failed to cover, so the loser of the game still covered the number.",
    why: "These are the games where the point spread and the scoreboard disagree. They are why a betting record and a win-loss record diverge.",
    how: "A game counts when it did not push and the team that won on the scoreboard did not cover. Both teams are charged with one such game, because one side won straight-up and the other side covered.",
  },
  sos: {
    id: "sos",
    title: "Strength of schedule",
    plain: "The average current winning percentage of the opponents on the schedule.",
    why: "A pretty record against a soft slate is different from the same record against good teams. Remaining schedule strength is the part that can still change the seed.",
    how: "For each opponent, winning percentage = (wins + half a tie) / games played, using today’s ESPN records. Played SOS averages opponents already faced. Remaining SOS averages opponents still left. It is not the NFL tiebreaker formula, which uses final records of every opponent.",
    heavy: true,
  },
  "div-record": {
    id: "div-record",
    title: "Division record",
    plain: "Wins and losses against the other three teams in the division.",
    why: "It is the second tiebreaker for a division title, right after head-to-head.",
    how: "ESPN’s “vs. Div.” field.",
  },
  "conf-record": {
    id: "conf-record",
    title: "Conference record",
    plain: "Wins and losses against the other 15 teams in the conference.",
    why: "It is a main wild-card tiebreaker after head-to-head.",
    how: "ESPN’s “vs. Conf.” field.",
  },
  fpi: {
    id: "fpi",
    title: "ESPN FPI",
    plain: "ESPN’s Football Power Index: how many points this team is better or worse than an average team on a neutral field.",
    why: "It is an outside rating, separate from Skol Ledger’s Monte Carlo. When the two disagree, you are looking at two models, not a broken number.",
    how: "ESPN’s 2026 power index endpoint, predictive named fpi. Rank is ESPN’s fpirank. Offensive, defensive, and special-teams pieces are that same endpoint’s point components, not per-play EPA.",
  },
  "fpi-prob": {
    id: "fpi-prob",
    title: "ESPN FPI probability",
    plain: "ESPN’s own chance that this team wins the division, makes the playoffs, reaches the conference title game, or wins the Super Bowl.",
    why: "It is a second opinion next to the Skol Ledger simulation. The inputs and the tiebreakers are ESPN’s, not ours.",
    how: "Taken straight from the FPI feed: probwindiv, probmakeplayoffs, probmakeconfchamp, probwintitle. ESPN already reports them as percents. A missing field is hidden.",
  },
  "off-epa": {
    id: "off-epa",
    title: "Offensive EPA per play",
    plain: "How many expected points the offense adds, on average, every time it runs a scrimmage play.",
    why: "A positive number means the offense has been making its situation better. Yards can lie; EPA asks whether the play helped the team score.",
    how: "Mean of nflverse expected points added on 2026 regular-season plays flagged pass or rush. Special teams and kicks are not in this number.",
    heavy: true,
  },
  "def-epa": {
    id: "def-epa",
    title: "EPA allowed per play",
    plain: "The same EPA number, from the defense’s point of view. Lower is better.",
    why: "A defense that allows negative EPA is making offenses worse than expected.",
    how: "Mean EPA of scrimmage plays where this team is the defense, 2026 regular season, nflverse play-by-play.",
  },
  "st-epa": {
    id: "st-epa",
    title: "Special teams EPA per play",
    plain: "Expected points added on punts, kickoffs, field goals, and extra points.",
    why: "Hidden yards show up here. A strong offense and defense can still leak points on kicks.",
    how: "Mean EPA of those four play types when this team is the possessing team on the kick. Sample size is the play count shown beside it.",
  },
  composite: {
    id: "composite",
    title: "EPA composite",
    plain: "One number that blends offensive EPA, defensive EPA allowed, and special teams.",
    why: "It is this desk’s power rating. It is not Football Outsiders DVOA and it is not ESPN FPI. Higher is better.",
    how: "Composite = (5 × offensive EPA/play + 4 × (negative of EPA allowed) + 1 × special-teams EPA/play) / 10. Weights are a choice: offense a bit heavier than defense, special teams a small slice. Rank is 1–32 on that number. The week chart is the same formula using only plays through that week, so it is season-to-date, not a single-game spike.",
    heavy: true,
  },
  "success-rate": {
    id: "success-rate",
    title: "Success rate",
    plain: "The share of scrimmage plays that count as a success.",
    why: "Success rate ignores the one long bomb and asks how often the offense stays on schedule.",
    how: "nflverse’s success flag, averaged on pass and rush plays. Roughly: 50% of needed yards on first down, 70% on second, 100% on third or fourth. Defensive success allowed uses the opponent’s flag on plays against this defense.",
    heavy: true,
  },
  explosive: {
    id: "explosive",
    title: "Explosive play rate",
    plain: "The share of scrimmage plays that gain 20 or more yards.",
    why: "Explosives swing games even when the rest of the drive is ordinary. Rate allowed is the same stat against the defense.",
    how: "Count of scrimmage plays with yards_gained ≥ 20, divided by scrimmage plays. nflverse 2026 regular season.",
  },
  "red-zone": {
    id: "red-zone",
    title: "Red-zone touchdown rate",
    plain: "Of the drives that reached the opponent’s 20, how many ended in a touchdown.",
    why: "Moving the ball and scoring are different skills. A low rate means points are being left on the field.",
    how: "A trip is a drive (nflverse drive id) with a scrimmage play at yardline 20 or closer. It is a touchdown trip if that drive also has a touchdown credited to the offense. Game pages also show ESPN’s red-zone line from the box score, which can differ by a trip or two.",
  },
  "sack-rate": {
    id: "sack-rate",
    title: "Sack rate allowed",
    plain: "Sacks divided by dropbacks faced.",
    why: "It is how often the quarterback is tackled before the throw. It is not pressure rate. Pressure is not in this season’s play-by-play file, so it is not shown.",
    how: "nflverse sack flag divided by qb_dropback plays where this team is on defense.",
  },
  "qb-hit-rate": {
    id: "qb-hit-rate",
    title: "QB hit rate allowed",
    plain: "Plays with a quarterback hit, divided by dropbacks faced.",
    why: "Hits include sacks and also hits on throws. It is still not a full pressure rate, which would count hurries. Hurries are not in the file.",
    how: "nflverse qb_hit flag / dropbacks faced.",
  },
  "turnover-margin": {
    id: "turnover-margin",
    title: "Turnover margin",
    plain: "Takeaways minus giveaways. Positive means the team has taken the ball more often than it has given it away.",
    why: "Turnovers are loud and somewhat lucky. A big margin can inflate a record relative to the underlying offense and defense.",
    how: "From nflverse team-week stats: giveaways = interceptions thrown + fumbles lost on pass, rush, and reception plays. Takeaways = defensive interceptions + opponent fumbles recovered.",
  },
  "pass-rate": {
    id: "pass-rate",
    title: "Pass rate",
    plain: "Pass plays divided by pass plays plus run plays.",
    why: "It is the simplest description of how an offense chooses to play. The tendency clusters use it.",
    how: "nflverse pass and rush flags on scrimmage plays. Kneels are not in the denominator when they are not flagged as a rush.",
  },
  shotgun: {
    id: "shotgun",
    title: "Shotgun rate",
    plain: "The share of scrimmage plays with the quarterback in shotgun.",
    why: "Shotgun usually means an offense is in passing posture. It is a tendency, not a scheme name.",
    how: "nflverse shotgun flag divided by scrimmage plays.",
  },
  "no-huddle": {
    id: "no-huddle",
    title: "No-huddle rate",
    plain: "The share of scrimmage plays without a huddle.",
    why: "It is the closest thing in this dataset to tempo. Motion rate is not in the file, so it is not shown.",
    how: "nflverse no_huddle flag divided by scrimmage plays.",
  },
  cluster: {
    id: "cluster",
    title: "Tendency cluster",
    plain: "A group of teams with a similar mix of pass rate, shotgun rate, and no-huddle rate.",
    why: "It is a way to say “teams that play a bit like this one.” It is not a coverage shell and it is not a blitz family. Those columns are not in the 2026 play-by-play.",
    how: "k-means with 4 groups on the three rates after each rate is scaled to its league mean and spread. Teams with fewer than 100 scrimmage plays are left out. The label is the group’s average rates, not a scheme nickname.",
  },
  "model-prob": {
    id: "model-prob",
    title: "Skol Ledger probability",
    plain: "The share of simulated seasons in which this thing happened.",
    why: "It is a forecast from one model: market prices where lines exist, team ratings where they do not, then the NFL bracket. It is not a sportsbook price.",
    how: "Monte Carlo. Each remaining game draws a margin from a normal curve with standard deviation 13.2 points, centered so the favorite matches the de-vigged moneyline, else the spread, else the rating. The season is re-seeded with the tiebreakers in the attached simulator, the bracket is played (higher seed hosts, home field worth 1.5 points), and the Super Bowl is neutral. The headline Vikings numbers are from 200,000 sims on Dec 8, 2026. The What If Machine runs 20,000 in your browser. AFC team odds on club pages come from a 20,000-sim refresh of the same code.",
    heavy: true,
  },
  "bye-value": {
    id: "bye-value",
    title: "Value of the bye",
    plain: "How much more often a 1 seed reaches and wins the Super Bowl than a 2 seed, in this model.",
    why: "The bye is not just a week off. The 1 seed skips the wild-card round and hosts the divisional. The table shows what that has been worth in the simulations.",
    how: "For each final Vikings seed, the playoff bracket was re-simulated about 40,000 times using the ratings. Read down the “win Super Bowl” column. The gap between seed 1 and seed 2 is the bye’s value for this roster, not a universal NFL constant.",
    heavy: true,
  },
  "implied-prob": {
    id: "implied-prob",
    title: "Implied probability",
    plain: "The chance baked into an American price, before removing the sportsbook’s margin.",
    why: "A −150 price is not “150 percent.” Converted, it is a probability, and the two sides of a game add up to more than 100% because of the vig.",
    how: "If the American price is positive, probability = 100 / (price + 100). If it is negative, probability = −price / (−price + 100). De-vigged probability divides each side by the sum of the two sides so they add to 100%.",
    heavy: true,
  },
  moneyline: {
    id: "moneyline",
    title: "Moneyline",
    plain: "The price to bet a team to win the game, with no point spread.",
    why: "Minus prices are favorites (you risk more to win $100). Plus prices are underdogs (you risk $100 to win the number).",
    how: "ESPN scoreboard moneyline, DraftKings. The model’s win probability for a game with a moneyline is the de-vigged pair, not either side alone.",
  },
  spread: {
    id: "spread",
    title: "Point spread",
    plain: "The number of points the favorite must win by. Negative means that team is favored.",
    why: "The spread is the market’s expected margin, not a prediction that the game lands on that number.",
    how: "Parsed from ESPN’s line detail, such as “MIN −4.5”. The home line is negative when the home team is favored. When no moneyline is posted, the model turns the spread into a win probability with a normal curve of standard deviation 13.2.",
  },
  total: {
    id: "total",
    title: "Game total",
    plain: "The posted number for combined points by both teams.",
    why: "It is the market’s pace number. It does not say who wins.",
    how: "ESPN over/under on the scoreboard for future games, and the closing total on the game summary for games already played.",
  },
  polymarket: {
    id: "polymarket",
    title: "Polymarket price",
    plain: "The price of a Yes share on Polymarket, which trades between 0 and 1 and is already a probability.",
    why: "It is a traded forecast, not our model and not a sportsbook. People can buy and sell it, so it moves for reasons that include the news.",
    how: "Public Gamma API for the market, CLOB prices-history for the sparkline. Only markets that are still open are shown as live. A green arrow means the Yes price is higher than the previous point in that history.",
  },
  "monte-carlo": {
    id: "monte-carlo",
    title: "The simulation",
    plain: "The season is played out thousands of times. The percentage is how often the outcome showed up.",
    why: "One season is one path. The percentage is the pile of paths. A 30% chance still fails in most of them.",
    how: "See the model probability entry for the exact draw, the 13.2-point margin, the 1.5-point home field, and the bracket. Tiebreakers follow the attached Python simulator, including an inverted strength-of-schedule step that the original code comments on. That step rarely picks a seed. Future ties are ignored. Key numbers (3 and 7) are not special. Ratings do not update inside a single simulation.",
    heavy: true,
  },
  tiebreakers: {
    id: "tiebreakers",
    title: "Seeding tiebreakers",
    plain: "The rules that order teams with the same record.",
    why: "Minnesota’s seed is often decided by a tiebreaker, not by an extra win.",
    how: "Division: head-to-head, division record, common games (at least 4), conference record, strength of victory, strength of schedule, net points, then a coin flip. Wild card: the same list without division record, and only the best remaining team from each division can be chosen. The original simulator scores strength of schedule backwards (lower opponent winning percentage wins). Skol Ledger keeps that so the What If Machine matches the published run. Net points stand in for the deeper point-ranking steps.",
    heavy: true,
  },
  swing: {
    id: "swing",
    title: "Swing",
    plain: "How many percentage points a single game moves a Vikings goal, depending on who wins it.",
    why: "It is the rooting guide. A game with a big swing is worth caring about even if Minnesota is not playing.",
    how: "From the 200,000-sim run. For each remaining game, the average of the goal among sims where the home team won, minus the average where the away team won. The table shows the absolute gap.",
  },
  "player-window": {
    id: "player-window",
    title: "L1 / L3 / L5",
    plain: "A player’s per-game average over their last 1, last 3, or last 5 appearances.",
    why: "Season totals hide a hot or cold month. The window is recent form. It is hidden when the player does not have that many games.",
    how: "nflverse player-week stats, regular season, ordered by week. L3 is the mean of the last three games, not the sum. Trend yards = L3 scrimmage yards per game minus the season per-game average. Scrimmage yards = passing + rushing + receiving.",
  },
  "qb-dropback": {
    id: "qb-dropback",
    title: "Quarterback on dropbacks",
    plain: "A passer’s EPA, completion rate, and sack rate when he drops back.",
    why: "It describes the quarterback’s season. It is not a blitz split. Blitz counts and coverage shells are not in this play-by-play file, so those splits are omitted rather than guessed.",
    how: "nflverse plays with qb_dropback = 1, grouped by passer. Completion rate uses complete and incomplete passes plus interceptions, and does not put sacks in the denominator. Sack rate is sacks divided by dropbacks. Minimum 20 dropbacks.",
  },
  injury: {
    id: "injury",
    title: "Injury report",
    plain: "ESPN’s current status and the short note attached to it.",
    why: "A questionable player can still play. An out player cannot. The note is ESPN’s text, not a Skol Ledger diagnosis.",
    how: "ESPN NFL injuries feed. Active players with no note are hidden. Active players with a practice note are listed separately from Out, Doubtful, and Questionable.",
  },
  weather: {
    id: "weather",
    title: "Weather",
    plain: "A forecast when the game is inside the next 16 days, otherwise a climate normal. Indoor roofs skip the weather.",
    why: "Wind and cold change totals and kicking. A dome does not have a forecast that matters.",
    how: "Open-Meteo. Forecast endpoint if the date is within 16 days. Otherwise the average of that calendar day in the Open-Meteo archive for 2015–2024, labeled as a normal, not a forecast. Domes and retractable roofs are marked indoor and are not given a number. Stadium coordinates live in the team table.",
  },
  "news-score": {
    id: "news-score",
    title: "Default news rank",
    plain: "A blend of how new an item is and how important or engaged it looks. Fresh important items stay near the top. Old items fall off.",
    why: "Purely newest buries a big injury under a pile of ordinary posts. Purely popular keeps a viral post on top for days. The default is the middle.",
    how: "Age in hours from publication. Recency = 0.5 ^ (age / 30), a 30-hour half-life. Importance is the Jev alert tier when that row exists (high 1, medium 0.65, low 0.3), otherwise a keyword score: 0.85 for ruled out / IR / season-ending, 0.7 for injury language, 0.6 for transactions, 0.15 otherwise. Engagement = log(1 + likes + 2×reposts + replies) / log(1 + 5000), capped at 1. Articles without counts contribute 0. Hot = 0.7×importance + 0.3×engagement. Score = recency × (1 + 2.2×hot). A hot pin shows when hot ≥ 0.55 and the item is under 36 hours old. Newest ignores the score. Popular sorts by raw likes + reposts + replies, then importance.",
    heavy: true,
  },
  "win-prob": {
    id: "win-prob",
    title: "Win probability chart",
    plain: "ESPN’s estimate, play by play, of the chance the home team eventually won.",
    why: "The shape shows when the game broke. A late cliff is a different story from a wire-to-wire lead.",
    how: "ESPN game summary winprobability series, downsampled to at most 48 points. The vertical axis is the home team’s win probability.",
  },
};

export function entry(id: string): GlossaryEntry {
  return (
    GLOSSARY[id] || {
      id,
      title: "Statistic",
      plain: "A figure computed from the public feeds listed on this page.",
      why: "Open the glossary if the label is unfamiliar.",
      how: "Shown only when the underlying feed contained it.",
    }
  );
}

export function exploreLinks(id: string, abbr = "MIN") {
  const team = abbr || "MIN";
  const base = [
    { label: "ESPN", href: espnTeam(team) },
    { label: "Pro-Football-Reference", href: pfrTeam(team) },
    { label: "Polymarket", href: "https://polymarket.com/search?_q=minnesota%20vikings" },
    { label: "DraftKings NFL", href: "https://sportsbook.draftkings.com/leagues/football/nfl" },
  ];
  if (id === "spread" || id === "moneyline" || id === "total" || id === "implied-prob" || id === "ats" || id === "ou") {
    base[0] = { label: "ESPN odds", href: "https://www.espn.com/nfl/odds" };
  }
  if (id === "polymarket") {
    return [
      { label: "Polymarket", href: "https://polymarket.com/search?_q=minnesota%20vikings" },
      { label: "Gamma API", href: "https://gamma-api.polymarket.com/public-search?q=Vikings" },
    ];
  }
  if (id === "fpi" || id === "fpi-prob") {
    base[0] = { label: "ESPN FPI", href: "https://www.espn.com/nfl/fpi" };
  }
  return base;
}

export const HEAVY = Object.values(GLOSSARY).filter((g) => g.heavy);

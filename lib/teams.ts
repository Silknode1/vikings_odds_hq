export type Roof = "outdoor" | "dome" | "retractable";

export type TeamMeta = {
  city: string;
  name: string;
  nick: string;
  pfr: string;
  color: string;
  stadium: string;
  lat: number;
  lon: number;
  tz: string;
  roof: Roof;
};

/** Stadium coordinates are for weather. Domes and retractable roofs are treated as indoor. */
export const TEAM_META: Record<string, TeamMeta> = {
  ARI: { city: "Arizona", name: "Arizona Cardinals", nick: "Cardinals", pfr: "crd", color: "#97233F", stadium: "State Farm Stadium", lat: 33.5276, lon: -112.2626, tz: "America/Phoenix", roof: "retractable" },
  ATL: { city: "Atlanta", name: "Atlanta Falcons", nick: "Falcons", pfr: "atl", color: "#A71930", stadium: "Mercedes-Benz Stadium", lat: 33.7554, lon: -84.4008, tz: "America/New_York", roof: "retractable" },
  BAL: { city: "Baltimore", name: "Baltimore Ravens", nick: "Ravens", pfr: "rav", color: "#241773", stadium: "M&T Bank Stadium", lat: 39.278, lon: -76.6227, tz: "America/New_York", roof: "outdoor" },
  BUF: { city: "Buffalo", name: "Buffalo Bills", nick: "Bills", pfr: "buf", color: "#00338D", stadium: "Highmark Stadium", lat: 42.7738, lon: -78.787, tz: "America/New_York", roof: "outdoor" },
  CAR: { city: "Carolina", name: "Carolina Panthers", nick: "Panthers", pfr: "car", color: "#0085CA", stadium: "Bank of America Stadium", lat: 35.2258, lon: -80.8528, tz: "America/New_York", roof: "outdoor" },
  CHI: { city: "Chicago", name: "Chicago Bears", nick: "Bears", pfr: "chi", color: "#0B162A", stadium: "Soldier Field", lat: 41.8623, lon: -87.6167, tz: "America/Chicago", roof: "outdoor" },
  CIN: { city: "Cincinnati", name: "Cincinnati Bengals", nick: "Bengals", pfr: "cin", color: "#FB4F14", stadium: "Paycor Stadium", lat: 39.0954, lon: -84.516, tz: "America/New_York", roof: "outdoor" },
  CLE: { city: "Cleveland", name: "Cleveland Browns", nick: "Browns", pfr: "cle", color: "#311D00", stadium: "Huntington Bank Field", lat: 41.5061, lon: -81.6995, tz: "America/New_York", roof: "outdoor" },
  DAL: { city: "Dallas", name: "Dallas Cowboys", nick: "Cowboys", pfr: "dal", color: "#003594", stadium: "AT&T Stadium", lat: 32.7473, lon: -97.0945, tz: "America/Chicago", roof: "retractable" },
  DEN: { city: "Denver", name: "Denver Broncos", nick: "Broncos", pfr: "den", color: "#FB4F14", stadium: "Empower Field", lat: 39.7439, lon: -105.0201, tz: "America/Denver", roof: "outdoor" },
  DET: { city: "Detroit", name: "Detroit Lions", nick: "Lions", pfr: "det", color: "#0076B6", stadium: "Ford Field", lat: 42.34, lon: -83.0456, tz: "America/Detroit", roof: "dome" },
  GB: { city: "Green Bay", name: "Green Bay Packers", nick: "Packers", pfr: "gnb", color: "#203731", stadium: "Lambeau Field", lat: 44.5013, lon: -88.0622, tz: "America/Chicago", roof: "outdoor" },
  HOU: { city: "Houston", name: "Houston Texans", nick: "Texans", pfr: "htx", color: "#03202F", stadium: "NRG Stadium", lat: 29.6847, lon: -95.4107, tz: "America/Chicago", roof: "retractable" },
  IND: { city: "Indianapolis", name: "Indianapolis Colts", nick: "Colts", pfr: "clt", color: "#002C5F", stadium: "Lucas Oil Stadium", lat: 39.7601, lon: -86.1639, tz: "America/New_York", roof: "retractable" },
  JAX: { city: "Jacksonville", name: "Jacksonville Jaguars", nick: "Jaguars", pfr: "jax", color: "#006778", stadium: "EverBank Stadium", lat: 30.3239, lon: -81.6373, tz: "America/New_York", roof: "outdoor" },
  KC: { city: "Kansas City", name: "Kansas City Chiefs", nick: "Chiefs", pfr: "kan", color: "#E31837", stadium: "Arrowhead Stadium", lat: 39.0489, lon: -94.4839, tz: "America/Chicago", roof: "outdoor" },
  LAC: { city: "Los Angeles", name: "Los Angeles Chargers", nick: "Chargers", pfr: "sdg", color: "#0080C6", stadium: "SoFi Stadium", lat: 33.9535, lon: -118.3392, tz: "America/Los_Angeles", roof: "dome" },
  LAR: { city: "Los Angeles", name: "Los Angeles Rams", nick: "Rams", pfr: "ram", color: "#003594", stadium: "SoFi Stadium", lat: 33.9535, lon: -118.3392, tz: "America/Los_Angeles", roof: "dome" },
  LV: { city: "Las Vegas", name: "Las Vegas Raiders", nick: "Raiders", pfr: "rai", color: "#A5ACAF", stadium: "Allegiant Stadium", lat: 36.0909, lon: -115.1833, tz: "America/Los_Angeles", roof: "dome" },
  MIA: { city: "Miami", name: "Miami Dolphins", nick: "Dolphins", pfr: "mia", color: "#008E97", stadium: "Hard Rock Stadium", lat: 25.958, lon: -80.2389, tz: "America/New_York", roof: "outdoor" },
  MIN: { city: "Minnesota", name: "Minnesota Vikings", nick: "Vikings", pfr: "min", color: "#4F2683", stadium: "U.S. Bank Stadium", lat: 44.9736, lon: -93.2575, tz: "America/Chicago", roof: "retractable" },
  NE: { city: "New England", name: "New England Patriots", nick: "Patriots", pfr: "nwe", color: "#002244", stadium: "Gillette Stadium", lat: 42.0909, lon: -71.2643, tz: "America/New_York", roof: "outdoor" },
  NO: { city: "New Orleans", name: "New Orleans Saints", nick: "Saints", pfr: "nor", color: "#D3BC8D", stadium: "Caesars Superdome", lat: 29.9511, lon: -90.0812, tz: "America/Chicago", roof: "dome" },
  NYG: { city: "New York", name: "New York Giants", nick: "Giants", pfr: "nyg", color: "#0B2265", stadium: "MetLife Stadium", lat: 40.8128, lon: -74.0742, tz: "America/New_York", roof: "outdoor" },
  NYJ: { city: "New York", name: "New York Jets", nick: "Jets", pfr: "nyj", color: "#125740", stadium: "MetLife Stadium", lat: 40.8128, lon: -74.0742, tz: "America/New_York", roof: "outdoor" },
  PHI: { city: "Philadelphia", name: "Philadelphia Eagles", nick: "Eagles", pfr: "phi", color: "#004C54", stadium: "Lincoln Financial Field", lat: 39.9008, lon: -75.1675, tz: "America/New_York", roof: "outdoor" },
  PIT: { city: "Pittsburgh", name: "Pittsburgh Steelers", nick: "Steelers", pfr: "pit", color: "#FFB612", stadium: "Acrisure Stadium", lat: 40.4468, lon: -80.0158, tz: "America/New_York", roof: "outdoor" },
  SEA: { city: "Seattle", name: "Seattle Seahawks", nick: "Seahawks", pfr: "sea", color: "#002244", stadium: "Lumen Field", lat: 47.5952, lon: -122.3316, tz: "America/Los_Angeles", roof: "outdoor" },
  SF: { city: "San Francisco", name: "San Francisco 49ers", nick: "49ers", pfr: "sfo", color: "#AA0000", stadium: "Levi's Stadium", lat: 37.4032, lon: -121.9698, tz: "America/Los_Angeles", roof: "outdoor" },
  TB: { city: "Tampa Bay", name: "Tampa Bay Buccaneers", nick: "Buccaneers", pfr: "tam", color: "#D50A0A", stadium: "Raymond James Stadium", lat: 27.9759, lon: -82.5033, tz: "America/New_York", roof: "outdoor" },
  TEN: { city: "Tennessee", name: "Tennessee Titans", nick: "Titans", pfr: "oti", color: "#0C2340", stadium: "Nissan Stadium", lat: 36.1665, lon: -86.7713, tz: "America/Chicago", roof: "outdoor" },
  WSH: { city: "Washington", name: "Washington Commanders", nick: "Commanders", pfr: "was", color: "#5A1414", stadium: "Northwest Stadium", lat: 38.9076, lon: -76.8644, tz: "America/New_York", roof: "outdoor" },
};

export const ABBRS = Object.keys(TEAM_META);

export function meta(abbr: string) {
  return TEAM_META[abbr];
}

export function indoor(abbr: string) {
  const roof = TEAM_META[abbr]?.roof;
  return roof === "dome" || roof === "retractable";
}

export function logo(abbr: string) {
  return `https://a.espncdn.com/i/teamlogos/nfl/500/${abbr.toLowerCase()}.png`;
}

export function espnTeam(abbr: string) {
  return `https://www.espn.com/nfl/team/_/name/${abbr.toLowerCase()}`;
}

export function pfrTeam(abbr: string, season = 2026) {
  const code = TEAM_META[abbr]?.pfr || abbr.toLowerCase();
  return `https://www.pro-football-reference.com/teams/${code}/${season}.htm`;
}

export function espnGame(id: string) {
  return `https://www.espn.com/nfl/game/_/gameId/${id}`;
}

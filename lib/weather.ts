import { TEAM_META, indoor } from "@/lib/teams";

export type WeatherReport = {
  indoor: boolean;
  roof?: string;
  venue: string;
  method?: "forecast" | "climate-normal";
  date?: string;
  summary?: string;
  tempMaxF?: number | null;
  tempMinF?: number | null;
  precipPct?: number | null;
  precipIn?: number | null;
  windMph?: number | null;
  note?: string;
};

const cache = new Map<string, WeatherReport>();

function avg(nums: number[]) {
  if (!nums.length) return null;
  return Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10;
}

async function getJson(url: string) {
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`weather ${res.status}`);
  return res.json();
}

export async function weatherFor(abbr: string, date: string): Promise<WeatherReport> {
  const key = `${abbr}|${date}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const meta = TEAM_META[abbr];
  if (!meta) return { indoor: false, venue: abbr, note: "No stadium on file." };
  if (indoor(abbr)) {
    const report: WeatherReport = {
      indoor: true,
      roof: meta.roof,
      venue: meta.stadium,
      note: meta.roof === "retractable" ? "Retractable roof. Treated as indoor, so no forecast." : "Dome. No weather number.",
    };
    cache.set(key, report);
    return report;
  }
  const target = new Date(`${date}T18:00:00Z`);
  const days = (target.getTime() - Date.now()) / 86400000;
  try {
    if (days <= 16 && days >= -1) {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${meta.lat}&longitude=${meta.lon}` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max` +
        `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${encodeURIComponent(meta.tz)}&forecast_days=16`;
      const data = await getJson(url);
      const idx = (data.daily?.time || []).indexOf(date);
      const i = idx >= 0 ? idx : 0;
      const report: WeatherReport = {
        indoor: false,
        roof: "outdoor",
        venue: meta.stadium,
        method: "forecast",
        date: data.daily?.time?.[i],
        tempMaxF: data.daily?.temperature_2m_max?.[i] ?? null,
        tempMinF: data.daily?.temperature_2m_min?.[i] ?? null,
        precipPct: data.daily?.precipitation_probability_max?.[i] ?? null,
        windMph: data.daily?.wind_speed_10m_max?.[i] ?? null,
      };
      cache.set(key, report);
      return report;
    }
    const md = date.slice(5);
    const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
    const rows = await Promise.all(
      years.map(async (year) => {
        const url =
          `https://archive-api.open-meteo.com/v1/archive?latitude=${meta.lat}&longitude=${meta.lon}` +
          `&start_date=${year}-${md}&end_date=${year}-${md}` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
          `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`;
        try {
          return await getJson(url);
        } catch {
          return null;
        }
      }),
    );
    const maxes: number[] = [];
    const mins: number[] = [];
    const rain: number[] = [];
    const wind: number[] = [];
    for (const row of rows) {
      const d = row?.daily;
      if (!d) continue;
      if (typeof d.temperature_2m_max?.[0] === "number") maxes.push(d.temperature_2m_max[0]);
      if (typeof d.temperature_2m_min?.[0] === "number") mins.push(d.temperature_2m_min[0]);
      if (typeof d.precipitation_sum?.[0] === "number") rain.push(d.precipitation_sum[0]);
      if (typeof d.wind_speed_10m_max?.[0] === "number") wind.push(d.wind_speed_10m_max[0]);
    }
    if (!maxes.length) throw new Error("empty climate");
    const report: WeatherReport = {
      indoor: false,
      roof: "outdoor",
      venue: meta.stadium,
      method: "climate-normal",
      date,
      tempMaxF: avg(maxes),
      tempMinF: avg(mins),
      precipIn: avg(rain.map((mm) => mm / 25.4)),
      windMph: avg(wind),
      note: `Average of ${maxes.length} years (2015–2024) for this calendar day. Not a forecast.`,
    };
    cache.set(key, report);
    return report;
  } catch {
    return { indoor: false, roof: "outdoor", venue: meta.stadium, date, note: "Weather service did not return this date." };
  }
}

export function projectPlayoffDates(lastRegularSeasonIso: string) {
  const last = new Date(lastRegularSeasonIso);
  const saturday = new Date(last);
  saturday.setUTCDate(saturday.getUTCDate() + 6);
  while (saturday.getUTCDay() !== 6) saturday.setUTCDate(saturday.getUTCDate() + 1);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const add = (d: Date, days: number) => {
    const n = new Date(d);
    n.setUTCDate(n.getUTCDate() + days);
    return n;
  };
  return {
    wc: iso(saturday),
    div: iso(add(saturday, 7)),
    ccg: iso(add(saturday, 14)),
    sb: iso(add(saturday, 28)),
    note: "Projected from the last Week 18 kickoff on the ESPN calendar, then the usual Saturday-to-Saturday playoff spacing. Not an official release.",
  };
}

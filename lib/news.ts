import type { NewsItem } from "@/lib/data";

/** Default sort. Documented on the Wire page and in the news-score glossary entry. */
export const NEWS_FORMULA = {
  halfLifeHours: 30,
  importanceWeight: 0.7,
  engagementWeight: 0.3,
  hotBoost: 2.2,
  hotPinThreshold: 0.55,
  hotPinMaxAgeHours: 36,
  engagementCap: 5000,
};

export function keywordImportance(text: string) {
  if (/ruled out|season-ending|injured reserve|\bIR\b|torn |concussion/i.test(text)) return 0.85;
  if (/questionable|doubtful|injur|inactive/i.test(text)) return 0.7;
  if (/trade|released|signed|suspens|starting quarterback/i.test(text)) return 0.6;
  return 0.15;
}

export function jevImportance(tier?: string | null, signal?: unknown): number | null {
  if (!tier && (signal === undefined || signal === null)) return null;
  const t = (tier || "").toLowerCase();
  if (/(high|alert|red|critical)/.test(t)) return 1;
  if (/med/.test(t)) return 0.65;
  if (/low/.test(t)) return 0.3;
  if (signal && typeof signal === "object") {
    const obj = signal as Record<string, unknown>;
    const n = Number(obj.importance ?? obj.score ?? obj.value);
    if (Number.isFinite(n)) return Math.max(0, Math.min(1, n > 1 ? n / 100 : n));
  }
  return tier ? 0.4 : null;
}

export function publishedMs(item: NewsItem) {
  if (!item.publishedAt) return 0;
  const t = Date.parse(item.publishedAt);
  return Number.isNaN(t) ? 0 : t;
}

export function scoreItem(item: NewsItem, now = Date.now()) {
  const ms = publishedMs(item);
  const ageH = ms ? Math.max(0, (now - ms) / 36e5) : 24 * 14;
  const recency = Math.pow(0.5, ageH / NEWS_FORMULA.halfLifeHours);
  const fromJev = item.importance ?? null;
  const importance = fromJev ?? keywordImportance(`${item.headline || ""} ${item.body || ""}`);
  const rawEng = (item.likes || 0) + 2 * (item.reposts || 0) + (item.replies || 0);
  const engagement = Math.min(1, Math.log1p(rawEng) / Math.log1p(NEWS_FORMULA.engagementCap));
  const hot = NEWS_FORMULA.importanceWeight * importance + NEWS_FORMULA.engagementWeight * engagement;
  const score = recency * (1 + NEWS_FORMULA.hotBoost * hot);
  return {
    score,
    recency,
    importance,
    engagement,
    hot,
    rawEng,
    hotPin: hot >= NEWS_FORMULA.hotPinThreshold && ageH < NEWS_FORMULA.hotPinMaxAgeHours,
  };
}

export function sortNews(items: NewsItem[], mode: "default" | "newest" | "popular", now = Date.now()) {
  const decorated = items.map((item) => ({ item, ...scoreItem(item, now) }));
  if (mode === "newest") decorated.sort((a, b) => publishedMs(b.item) - publishedMs(a.item));
  else if (mode === "popular") decorated.sort((a, b) => b.rawEng - a.rawEng || b.importance - a.importance || publishedMs(b.item) - publishedMs(a.item));
  else decorated.sort((a, b) => b.score - a.score);
  return decorated;
}

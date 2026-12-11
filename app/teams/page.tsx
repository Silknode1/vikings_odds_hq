import { Stat } from "@/components/Stat";
import { simByTeam, standings } from "@/lib/data";
import { pct } from "@/lib/format";
import { logo } from "@/lib/teams";
import Link from "next/link";

export const metadata = { title: "The League" };
export const revalidate = 3600;

export default async function TeamsPage() {
  const teams = await standings();
  const sim = await simByTeam();
  const confs = ["NFC", "AFC"];
  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-gold">The League</p>
        <h1 className="display text-4xl">All 32</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Records are ESPN’s. Playoff odds on NFC clubs are the Dec 8 run of 200,000 sims. AFC clubs use a 20,000-sim refresh of the same model. FPI is ESPN’s separate rating.
        </p>
      </header>
      {confs.map((conf) => (
        <section key={conf}>
          <h2 className="display mb-3 text-2xl">{conf}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {teams
              .filter((t) => t.conf === conf)
              .sort((a, b) => a.division.localeCompare(b.division) || (a.seed || 99) - (b.seed || 99))
              .map((t) => {
                const s = sim[t.abbr];
                return (
                  <Link key={t.abbr} href={`/teams/${t.abbr.toLowerCase()}`} className="glass lift block p-4">
                    <div className="flex items-center gap-3">
                      <img src={logo(t.abbr)} alt="" width={40} height={40} />
                      <div>
                        <p className="text-lg">{t.name}</p>
                        <p className="text-xs text-muted">{t.division} · seed {t.seed ?? "—"}</p>
                      </div>
                      <p className="num ml-auto text-2xl">{t.record}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <Stat id="fpi" inline value={t.fpi?.fpi?.toFixed(1) ?? "—"} label="FPI" abbr={t.abbr} />
                      <Stat id="model-prob" inline value={s ? pct(s.p_playoffs) : "—"} label="playoffs" abbr={t.abbr} source={s?.source} />
                      <Stat id="model-prob" inline value={s ? pct(s.p_div) : "—"} label="division" abbr={t.abbr} />
                      <Stat id="model-prob" inline value={s ? pct(s.p_win_sb, s.p_win_sb < 1 ? 2 : 1) : "—"} label="SB" abbr={t.abbr} />
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}

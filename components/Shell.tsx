import { Header, MobileNav } from "@/components/Nav";
import { Ticker } from "@/components/Ticker";
import { metaInfo } from "@/lib/data";
import type { Tick } from "@/lib/ticker";
import type { ReactNode } from "react";

export async function Shell({ ticker, children }: { ticker: Tick[]; children: ReactNode }) {
  const meta = await metaInfo();
  return (
    <>
      <Header />
      <Ticker items={ticker} />
      <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-6 pb-28 md:pb-16">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-24 text-xs leading-relaxed text-muted md:pb-8">
        <p>
          Skol Ledger is an independent Vikings desk. It is not affiliated with the Minnesota Vikings, the NFL, ESPN, or any sportsbook.
          Figures are shown only when a public feed contained them. Feeds pulled {meta.generatedAt}. The headline simulation is the Dec 8, 2026
          run of 200,000 seasons.
        </p>
        {meta.unavailable.length ? (
          <p className="mt-2">Not in the feeds, so not shown as numbers: {meta.unavailable.join(" ")}</p>
        ) : null}
      </footer>
      <MobileNav />
    </>
  );
}

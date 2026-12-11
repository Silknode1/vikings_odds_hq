import { Machine } from "@/components/Machine";
import { games, pageData, simState } from "@/lib/data";
import { projectPlayoffDates } from "@/lib/weather";
import { Suspense } from "react";

export const metadata = { title: "What If Machine" };

export default async function WhatIfPage({ searchParams }: { searchParams: Promise<{ g?: string; seed?: string }> }) {
  const sp = await searchParams;
  const state = await simState();
  const page = await pageData();
  const last = [...(await games())].filter((g) => g.week === 18).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const dates = projectPlayoffDates(last?.date || "2027-01-10T18:00:00Z");
  const seed = sp.seed === undefined || sp.seed === "" ? null : Number(sp.seed);
  return (
    <Suspense>
      <Machine
        state={state}
        baseline={{ make: page.head.makePlayoffs, div: page.head.div, host: page.head.hostAny, nfc: page.head.winNfc, sb: page.head.winSb }}
        dates={dates}
        initialLocks={sp.g || ""}
        initialSeed={seed !== null && Number.isFinite(seed) ? seed : null}
      />
    </Suspense>
  );
}

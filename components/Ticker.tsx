"use client";

import type { Tick } from "@/lib/ticker";
import { useReducedMotion } from "framer-motion";
import { useState } from "react";

export function Ticker({ items }: { items: Tick[] }) {
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const row = items.length ? items : [{ id: "x", text: "Skol Ledger" }];
  const loop = reduce ? row : [...row, ...row];
  return (
    <div className="ticker-wrap border-y border-white/10 bg-black/30 backdrop-blur-md" data-paused={paused || reduce ? "true" : "false"}>
      <div className="flex items-stretch">
        <button
          type="button"
          className="shrink-0 border-r border-white/10 px-3 text-[0.68rem] uppercase tracking-[0.18em] text-gold"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
        >
          {paused || reduce ? "Play" : "Pause"}
        </button>
        <div className="ticker-window">
          <div className={`ticker-track items-center py-2 ${reduce ? "flex-wrap px-3" : ""}`}>
            {loop.map((item, i) => (
              <a key={`${item.id}-${i}`} href={item.href || "/"} className="mx-5 whitespace-nowrap text-sm text-ink/90">
                {item.text}
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

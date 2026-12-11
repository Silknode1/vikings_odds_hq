"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export function CountUp({ value, digits = 1, suffix = "" }: { value: number; digits?: number; suffix?: string }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setV(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 800);
      const eased = 1 - (1 - p) ** 3;
      setV(value * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);
  return (
    <span className="num">
      {v.toFixed(digits)}
      {suffix}
    </span>
  );
}

export function HBars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const reduce = useReducedMotion();
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{r.label}</span>
            <span className="num text-gold">{r.value.toFixed(1)}%</span>
          </div>
          <div className="hbar">
            <motion.span
              initial={{ width: reduce ? `${(r.value / max) * 100}%` : 0 }}
              animate={{ width: `${(r.value / max) * 100}%` }}
              transition={{ duration: reduce ? 0 : 0.7 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LineChart({
  labels,
  series,
}: {
  labels: string[];
  series: { name: string; color: string; data: (number | null)[] }[];
}) {
  const reduce = useReducedMotion();
  const vals = series.flatMap((s) => s.data.filter((n): n is number => n !== null));
  if (vals.length < 2) return null;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const w = 640;
  const h = 220;
  const pad = 28;
  const xAt = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, labels.length - 1);
  const yAt = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (h - pad * 2);
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img">
        {series.map((s) => {
          let started = false;
          const d = s.data
            .map((v, i) => {
              if (v === null) return null;
              const cmd = started ? "L" : "M";
              started = true;
              return `${cmd}${xAt(i)},${yAt(v)}`;
            })
            .filter(Boolean)
            .join(" ");
          return (
            <motion.path
              key={s.name}
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth="2.4"
              strokeLinejoin="round"
              initial={{ pathLength: reduce ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduce ? 0 : 1 }}
            />
          );
        })}
        {labels.map((label, i) =>
          i % 2 === 0 ? (
            <text key={`${label}-${i}`} x={xAt(i)} y={h - 6} textAnchor="middle" fill="#c9bedb" fontSize="11">
              {label}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const w = 112;
  const h = 32;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 2 - ((v - min) / (max - min || 1)) * (h - 4);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={w} height={h} aria-hidden>
      <polyline fill="none" stroke="#f0c14d" strokeWidth="1.6" points={pts} />
    </svg>
  );
}

export function Move({ now, prev }: { now: number | null; prev: number | null }) {
  if (now === null || prev === null) return null;
  const delta = now - prev;
  if (Math.abs(delta) < 0.0005) return <span className="text-xs text-muted">flat</span>;
  const up = delta > 0;
  return (
    <span className={`num text-xs font-semibold ${up ? "text-good" : "text-bad"}`}>
      {up ? "▲" : "▼"} {Math.abs(delta * 100).toFixed(1)} pts
    </span>
  );
}

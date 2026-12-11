"use client";

import { entry, exploreLinks } from "@/lib/stats/glossary";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Props = {
  id: string;
  value: ReactNode;
  label?: string;
  detail?: string;
  source?: string;
  abbr?: string;
  inline?: boolean;
  className?: string;
};

export function Stat({ id, value, label, detail, source, abbr, inline, className }: Props) {
  const info = entry(id);
  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [sheet, setSheet] = useState(false);
  const [box, setBox] = useState({ top: 0, left: 0 });
  const ref = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const titleId = useId();
  const links = exploreLinks(id, abbr);

  function place() {
    const narrow = window.matchMedia("(max-width: 767px), (hover: none)").matches;
    setSheet(narrow);
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(352, window.innerWidth - 24);
    let left = r.left;
    if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12;
    setBox({ top: Math.min(r.bottom + 8, window.innerHeight - 280), left: Math.max(12, left) });
  }

  function show() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    place();
    setCaption(ref.current?.querySelector(".num")?.textContent || "");
    setOpen(true);
  }

  function hideSoon() {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 140);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (ref.current?.contains(t) || pop.current?.contains(t)) return;
      setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, [open]);

  const hoverable = typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

  const panel = open
    ? createPortal(
        <div
          ref={pop}
          role="dialog"
          aria-labelledby={titleId}
          className={`glass ${sheet ? "sheet" : "popover"}`}
          style={sheet ? undefined : { top: box.top, left: box.left }}
          onMouseEnter={show}
          onMouseLeave={hideSoon}
        >
          <p id={titleId} className="text-xs uppercase tracking-[0.16em] text-gold">
            {info.title}
          </p>
          <p className="num display mt-1 text-2xl">{caption || value}</p>
          {label ? <p className="text-sm text-muted">{label}</p> : null}
          <p className="mt-3 text-sm leading-relaxed">{detail || info.plain}</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <span className="text-ink">Why it matters. </span>
            {info.why}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <span className="text-ink">How it’s computed. </span>
            {info.how}
          </p>
          {source ? <p className="mt-2 text-xs text-gold">{source}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {links.map((l) => (
              <a key={l.href + l.label} href={l.href} target="_blank" rel="noreferrer" className="rounded-full border border-white/15 px-2.5 py-1 text-xs text-gold-2">
                {l.label}
              </a>
            ))}
            {info.heavy ? (
              <a href={`/explain/${info.id}`} className="rounded-full bg-gold px-2.5 py-1 text-xs font-semibold text-pitch">
                Explore
              </a>
            ) : null}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={`stat-btn ${inline ? "inline" : ""} ${className || ""}`}
        aria-expanded={open}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (hoverable) {
            show();
            return;
          }
          if (open) setOpen(false);
          else show();
        }}
        onMouseEnter={() => hoverable && show()}
        onMouseLeave={() => hoverable && hideSoon()}
        onFocus={show}
      >
        {label && !inline ? <span className="text-[0.68rem] uppercase tracking-[0.14em] text-muted">{label}</span> : null}
        <span className="num">{value}</span>
        {label && inline ? <span className="text-muted">{label}</span> : null}
      </button>
      {panel}
    </>
  );
}

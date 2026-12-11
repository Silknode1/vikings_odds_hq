"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Desk" },
  { href: "/what-if", label: "What If" },
  { href: "/odds", label: "Board" },
  { href: "/teams", label: "League" },
  { href: "/scouting", label: "Scout" },
  { href: "/news", label: "Wire" },
];

function active(path: string, href: string) {
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09070f]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <Horn />
          <span>
            <span className="display block text-xl leading-none">Skol Ledger</span>
            <span className="text-[0.68rem] uppercase tracking-[0.18em] text-muted">Minnesota desk</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Sections">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-3 py-1.5 text-sm ${active(path, l.href) ? "bg-white/12 text-gold" : "text-muted hover:text-ink"}`}
              aria-current={active(path, l.href) ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#09070f]/85 backdrop-blur-xl md:hidden" aria-label="Sections">
      <ul className="grid grid-cols-6">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className={`flex h-14 items-center justify-center text-[0.68rem] uppercase tracking-wide ${active(path, l.href) ? "text-gold" : "text-muted"}`}
              aria-current={active(path, l.href) ? "page" : undefined}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Horn() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
      <defs>
        <linearGradient id="horn" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe7a8" />
          <stop offset="1" stopColor="#f0c14d" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="12" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.2)" />
      <path d="M8 26c8-1 12-8 14-16 3 6 6 9 8 10-6 1-10 4-14 8-2-1-5-1-8-2z" fill="url(#horn)" />
    </svg>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Studio" },
  { href: "/expenses", label: "Money Ledger" },
  { href: "/history", label: "History" },
  { href: "/about", label: "Founder" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href) => (href === "/" ? pathname === "/" : pathname?.startsWith(href));

  return (
    <header className="sticky top-0 z-50 border-b border-emerald-400/25 bg-forest/95 backdrop-blur-xl shadow-[0_10px_36px_rgba(5,46,22,0.35)]">
      <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)} aria-label="BOLOS home">
          <span className="text-[22px] font-black tracking-[0.18em] text-white font-display">
            BOLOS<span className="glow-dot text-emerald-400">.</span>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-1.5">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                isActive(l.href)
                  ? "bg-emerald-400 text-[#052e16] shadow-[0_0_18px_rgba(52,211,153,0.45)]"
                  : "text-emerald-50/85 border border-transparent hover:bg-white/10 hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="md:hidden grid h-11 w-11 place-items-center rounded-xl border border-emerald-300/40 bg-white/10 text-emerald-100"
        >
          {open ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
      </nav>

      {open && (
        <div className="md:hidden border-t border-emerald-300/20 bg-[#04240f] px-4 py-3">
          <div className="flex flex-col gap-1.5">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-4 py-3.5 text-base font-semibold ${
                  isActive(l.href) ? "bg-emerald-400 text-[#052e16]" : "text-emerald-50 hover:bg-white/10"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

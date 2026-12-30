"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  deleteExpense,
  formatINR,
  loadData,
  saveData,
  toggleExpenseSettled,
  totals,
} from "@/lib/storage";
import { ExpenseRow } from "@/app/page";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "spent", label: "Spent" },
  { id: "collect", label: "To Collect (Udhar)" },
  { id: "pay", label: "To Pay" },
  { id: "settled", label: "Settled" },
];

export default function ExpensesPage() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    setData(loadData());
  }, []);

  const persist = (next) => {
    setData(next);
    saveData(next);
  };

  const money = useMemo(() => (data ? totals(data) : { spent: 0, collectPending: 0, payPending: 0 }), [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.expenses.filter((e) => {
      if (filter === "all") return true;
      if (filter === "settled") return e.settled;
      return e.type === filter;
    });
  }, [data, filter]);

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="glass-card h-64 rounded-3xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header className="rise-in">
        <p className="text-xs font-black tracking-[0.3em] text-emerald-600">INR LEDGER</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold text-[#052e16] sm:text-5xl">Money &amp; Udhar</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          Every rupee BOLOS heard across all your voice dumps, in one ledger. Mark entries settled
          as money moves, and nudge people on WhatsApp in one tap.
        </p>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <KpiCard label="Total Spent" value={money.spent} hint="All kharcha across every dump" tone="text-slate-800" />
        <KpiCard label="Pending To Collect" value={money.collectPending} hint="Udhar others owe you" tone="text-emerald-600" dark />
        <KpiCard label="Pending To Pay" value={money.payPending} hint="Money you still owe" tone="text-amber-600" />
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Ledger filters">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-4 py-2.5 text-sm font-bold transition ${
              filter === f.id
                ? "border-[#052e16] bg-[#052e16] text-white shadow"
                : "border-emerald-950/15 bg-white text-slate-600 hover:text-[#052e16]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-2.5">
        {filtered.length === 0 && (
          <div className="glass-card rounded-3xl px-5 py-12 text-center">
            <p className="font-bold text-[#052e16]">Nothing here yet</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
              Mention money in a voice dump — for example &ldquo;Rohan se 500 lene hain&rdquo; — and it will land in this ledger.
            </p>
            <Link href="/" className="mt-5 inline-block rounded-2xl bg-[#052e16] px-6 py-3.5 font-bold text-white transition hover:bg-[#064e3b]">
              Go to Voice Studio
            </Link>
          </div>
        )}
        {filtered.map((e) => (
          <ExpenseRow
            key={e.id}
            expense={e}
            showDate
            onToggleSettled={() => persist(toggleExpenseSettled(data, e.id))}
            onDelete={() => persist(deleteExpense(data, e.id))}
          />
        ))}
      </div>
    </div>
  );
}

function KpiCard({ label, value, hint, tone, dark = false }) {
  return (
    <div className={`rise-in rounded-3xl px-5 py-5 ${dark ? "bg-[#052e16] shadow-[0_24px_50px_rgba(5,46,22,0.35)]" : "glass-card"}`}>
      <div className={`text-[11px] font-black tracking-[0.22em] ${dark ? "text-emerald-200/80" : "text-slate-500"}`}>{label.toUpperCase()}</div>
      <div className={`mt-1.5 text-3xl font-black tabular-nums ${dark ? "text-white" : tone}`}>{formatINR(value)}</div>
      <div className={`mt-1 text-sm ${dark ? "text-emerald-100/70" : "text-slate-500"}`}>{hint}</div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  deleteDump,
  exportCSV,
  exportJSON,
  formatINR,
  loadData,
  saveData,
} from "@/lib/storage";

const FILTERS = [
  { id: "all", label: "All Dumps", short: "All" },
  { id: "tasks", label: "Has Tasks", short: "Tasks" },
  { id: "money", label: "Has Money Entries", short: "Money" },
];

function fmtDateTime(iso) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function fmtClock(sec) {
  if (!sec) return null;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function HistoryPage() {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    setData(loadData());
  }, []);

  const persist = (next) => {
    setData(next);
    saveData(next);
  };

  const filteredDumps = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.dumps.filter((d) => {
      const dumpTasks = data.tasks.filter((t) => t.dumpId === d.id);
      const dumpExpenses = data.expenses.filter((e) => e.dumpId === d.id);
      if (filter === "tasks" && dumpTasks.length === 0) return false;
      if (filter === "money" && dumpExpenses.length === 0) return false;
      if (!q) return true;
      const haystack = [
        d.summary,
        d.transcript,
        ...(d.detected_languages || []),
        ...dumpTasks.map((t) => t.title),
        ...dumpExpenses.map((e) => `${e.person_or_item} ${e.note} ${e.amount_inr}`),
        ...data.notes.filter((n) => n.dumpId === d.id).map((n) => n.text),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data, query, filter]);

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="glass-card h-64 rounded-3xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <header className="rise-in flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black tracking-[0.3em] text-emerald-600">BRAIN DUMP ARCHIVE</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold text-[#052e16] sm:text-5xl">History</h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
            Every voice dump you have made, searchable and exportable. Your data lives only in this browser.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => exportJSON(data)}
            disabled={data.dumps.length === 0}
            className="rounded-2xl bg-[#052e16] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#064e3b] disabled:opacity-40"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => exportCSV(data)}
            disabled={data.dumps.length === 0}
            className="rounded-2xl border-2 border-[#052e16] bg-white px-5 py-3.5 text-sm font-bold text-[#052e16] transition hover:bg-[#f4f8f5] disabled:opacity-40"
          >
            Export CSV
          </button>
        </div>
      </header>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          type="search"
          placeholder="Search transcripts, tasks, money notes…"
          aria-label="Search brain dumps"
          className="min-w-0 flex-1 rounded-2xl border border-emerald-950/15 bg-white px-4 py-3.5 text-base text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none shadow-sm"
        />
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="History filters">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`flex-1 whitespace-nowrap rounded-2xl border px-3 py-3 text-[13px] font-bold transition sm:flex-none sm:px-3.5 sm:text-sm ${
                filter === f.id
                  ? "border-[#052e16] bg-[#052e16] text-white shadow"
                  : "border-emerald-950/15 bg-white text-slate-600 hover:text-[#052e16]"
              }`}
            >
              <span className="hidden sm:inline">{f.label}</span>
              <span className="sm:hidden">{f.short}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {filteredDumps.length === 0 && (
          <div className="glass-card rounded-3xl px-5 py-12 text-center">
            <p className="font-bold text-[#052e16]">{data.dumps.length === 0 ? "No dumps yet" : "No dumps match your search"}</p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
              {data.dumps.length === 0
                ? "Your first voice note will be archived here automatically."
                : "Try a different word, or clear the filter above."}
            </p>
            {data.dumps.length === 0 && (
              <Link href="/" className="mt-5 inline-block rounded-2xl bg-[#052e16] px-6 py-3.5 font-bold text-white transition hover:bg-[#064e3b]">
                Record Your First Dump
              </Link>
            )}
          </div>
        )}

        {filteredDumps.map((d) => {
          const tasks = data.tasks.filter((t) => t.dumpId === d.id);
          const expenses = data.expenses.filter((e) => e.dumpId === d.id);
          const notes = data.notes.filter((n) => n.dumpId === d.id);
          const open = openId === d.id;
          return (
            <article key={d.id} className="glass-card rise-in rounded-3xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-[#052e16]">{fmtDateTime(d.createdAt)}</span>
                    <span className="rounded-full border border-emerald-600/30 bg-emerald-50 px-2 py-0.5 font-bold text-[#064e3b]">
                      {d.source === "mic" ? "Live mic" : d.source === "upload" ? "Upload" : "Text"}
                    </span>
                    {d.durationSec > 0 && <span>{fmtClock(d.durationSec)}</span>}
                    {d.detected_languages?.map((l) => (
                      <span key={l} className="rounded-full bg-[#052e16] px-2 py-0.5 font-bold text-emerald-100">{l}</span>
                    ))}
                  </div>
                  <h2 className="mt-2 text-lg font-bold leading-snug text-slate-900">{d.summary || "Untitled brain dump"}</h2>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-500">{d.transcript}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="rounded-full bg-[#f4f8f5] border border-emerald-950/10 px-2.5 py-1 text-slate-600">{tasks.length} task{tasks.length === 1 ? "" : "s"}</span>
                    <span className="rounded-full bg-[#f4f8f5] border border-emerald-950/10 px-2.5 py-1 text-slate-600">{expenses.length} money entr{expenses.length === 1 ? "y" : "ies"}</span>
                    <span className="rounded-full bg-[#f4f8f5] border border-emerald-950/10 px-2.5 py-1 text-slate-600">{notes.length} note{notes.length === 1 ? "" : "s"}</span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : d.id)}
                    className="rounded-xl bg-[#052e16] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#064e3b]"
                    aria-expanded={open}
                  >
                    {open ? "Close" : "Open"}
                  </button>
                  <button
                    type="button"
                    onClick={() => persist(deleteDump(data, d.id))}
                    className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 transition hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {open && (
                <div className="mt-5 grid gap-4 border-t border-emerald-950/10 pt-4 lg:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-black tracking-[0.2em] text-emerald-600">FULL TRANSCRIPT</h3>
                    <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{d.transcript || "No transcript stored."}</p>
                    {d.processingMs > 0 && (
                      <p className="mt-2 text-xs text-slate-400">Analyzed in {(d.processingMs / 1000).toFixed(1)} seconds</p>
                    )}
                  </div>
                  <div className="space-y-4">
                    {tasks.length > 0 && (
                      <div>
                        <h3 className="text-xs font-black tracking-[0.2em] text-emerald-600">TASKS</h3>
                        <ul className="mt-2 space-y-1.5">
                          {tasks.map((t) => (
                            <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3 py-2 text-sm">
                              <span className={t.done ? "text-slate-400 line-through" : "text-slate-800"}>{t.title}</span>
                              <span className="shrink-0 text-xs font-bold text-emerald-600">{t.priority}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {expenses.length > 0 && (
                      <div>
                        <h3 className="text-xs font-black tracking-[0.2em] text-emerald-600">MONEY</h3>
                        <ul className="mt-2 space-y-1.5">
                          {expenses.map((e) => (
                            <li key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3 py-2 text-sm">
                              <span className="text-slate-800">{e.person_or_item}{e.note ? ` — ${e.note}` : ""}</span>
                              <span className={`shrink-0 font-black tabular-nums ${e.type === "collect" ? "text-emerald-600" : "text-slate-800"}`}>
                                {formatINR(e.amount_inr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {notes.length > 0 && (
                      <div>
                        <h3 className="text-xs font-black tracking-[0.2em] text-emerald-600">NOTES</h3>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
                          {notes.map((n) => (
                            <li key={n.id}>{n.text}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

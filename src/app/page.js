"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import VoiceRecorder from "@/components/VoiceRecorder";
import {
  appendDump,
  buildCalendarUrl,
  deleteExpense,
  deleteNote,
  deleteTask,
  editTask,
  formatINR,
  loadData,
  saveData,
  toggleExpenseSettled,
  toggleTaskDone,
  totals,
  whatsappReminderUrl,
  whatsappShareUrl,
} from "@/lib/storage";

const TABS = [
  { id: "tasks", label: "Tasks" },
  { id: "money", label: "Money" },
  { id: "notes", label: "Notes" },
  { id: "transcript", label: "Transcript" },
];

const PRIORITY_STYLES = {
  High: "border-red-300 bg-red-50 text-red-700",
  Medium: "border-amber-300 bg-amber-50 text-amber-700",
  Low: "border-emerald-300 bg-emerald-50 text-emerald-700",
};

const EXPENSE_META = {
  spent: { label: "Spent", sign: "-", cls: "text-slate-800" },
  collect: { label: "To Collect", sign: "+", cls: "text-emerald-600" },
  pay: { label: "To Pay", sign: "-", cls: "text-amber-600" },
};

function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function fmtClock(sec) {
  if (!sec) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function SmallButton({ children, onClick, danger = false, href, dark = false }) {
  const cls = dark
    ? "rounded-lg bg-[#052e16] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#064e3b]"
    : danger
      ? "rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
      : "rounded-lg border border-emerald-600/35 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[#064e3b] transition hover:bg-emerald-100";
  if (href) {
    const external = href.startsWith("http");
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

export default function HomePage() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("tasks");
  const [toast, setToast] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const workspaceRef = useRef(null);

  useEffect(() => {
    setData(loadData());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const persist = (next) => {
    setData(next);
    saveData(next);
  };

  const handleResult = (result, meta) => {
    if (!data) return;
    const next = appendDump(data, result, meta);
    persist(next);
    const bits = [];
    if (result.tasks?.length) bits.push(`${result.tasks.length} task${result.tasks.length > 1 ? "s" : ""}`);
    if (result.expenses?.length) bits.push(`${result.expenses.length} money entr${result.expenses.length > 1 ? "ies" : "y"}`);
    if (result.notes?.length) bits.push(`${result.notes.length} note${result.notes.length > 1 ? "s" : ""}`);
    setToast(bits.length ? `Saved — ${bits.join(", ")} added to your workspace.` : "Saved. Open the Transcript tab to read it.");
    setTab(result.tasks?.length ? "tasks" : result.expenses?.length ? "money" : result.notes?.length ? "notes" : "transcript");
    requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const money = useMemo(() => (data ? totals(data) : { spent: 0, collectPending: 0, payPending: 0 }), [data]);
  const pendingTasks = data ? data.tasks.filter((t) => !t.done).length : 0;
  const latestDump = data && data.dumps.length ? data.dumps[0] : null;

  const latestItems = useMemo(() => {
    if (!latestDump || !data) return { tasks: [], expenses: [], notes: [] };
    return {
      tasks: data.tasks.filter((t) => t.dumpId === latestDump.id),
      expenses: data.expenses.filter((e) => e.dumpId === latestDump.id),
      notes: data.notes.filter((n) => n.dumpId === latestDump.id),
    };
  }, [data, latestDump]);

  const copyAll = async () => {
    if (!latestDump) return;
    const lines = [
      latestDump.summary,
      "",
      ...latestItems.tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.title} (${t.priority}${t.due_hint ? ", " + t.due_hint : ""})`),
      ...latestItems.expenses.map((e) => `- ${EXPENSE_META[e.type].label}: ${e.person_or_item} ${formatINR(e.amount_inr)}${e.settled ? " (settled)" : ""}`),
      ...latestItems.notes.map((n) => `- ${n.text}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setToast("Copied everything from the latest dump.");
    } catch {
      setToast("Copy failed in this browser. Use Share on WhatsApp instead.");
    }
  };

  const shareText = latestDump
    ? [
        latestDump.summary,
        ...latestItems.tasks.map((t) => `- ${t.title}`),
        ...latestItems.expenses.map((e) => `- ${EXPENSE_META[e.type].label}: ${e.person_or_item} ${formatINR(e.amount_inr)}`),
        ...latestItems.notes.map((n) => `- ${n.text}`),
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="h-64 rounded-3xl bg-white shadow-lg animate-pulse" />
      </div>
    );
  }

  const tabCount = {
    tasks: data.tasks.length,
    money: data.expenses.length,
    notes: data.notes.length,
    transcript: data.dumps.length,
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      {/* ---------- hero ---------- */}
      <section className="rise-in relative overflow-hidden rounded-b-[2rem] bg-gradient-to-br from-[#052e16] via-[#064e3b] to-[#052e16] px-6 pb-20 pt-12 text-center sm:px-10 sm:pt-16 shadow-[0_30px_70px_rgba(5,46,22,0.35)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl" />
        <span className="relative inline-flex items-center gap-2 rounded-full border border-emerald-300/40 bg-white/10 px-4 py-1.5 text-[11px] font-black tracking-[0.22em] text-emerald-100">
          <span className="glow-dot h-2 w-2 rounded-full bg-emerald-300" />
          HINGLISH VOICE-TO-ACTION BRAIN DUMP
        </span>
        <h1 className="relative mx-auto mt-5 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] text-white sm:text-6xl">
          Speak it. <span className="text-emerald-300">BOLOS</span> sorts it.
        </h1>
        <p className="relative mx-auto mt-4 max-w-2xl text-base leading-relaxed text-emerald-50/85 sm:text-lg">
          Record a messy voice note in Hindi, Hinglish, or English. BOLOS extracts tasks with deadlines,
          tracks money &amp; udhar in Rupees (₹), and writes clean notes — saved privately on your device.
        </p>
        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 text-emerald-50">No sign-up</span>
          <span className="rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 text-emerald-50">Private on-device storage</span>
          <span className="rounded-full bg-emerald-400 px-3.5 py-1.5 text-[#052e16]">Completely free</span>
        </div>
      </section>

      {/* ---------- studio ---------- */}
      <div className="relative z-10 mx-auto -mt-10 grid max-w-none gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="rise-in">
          <VoiceRecorder
            onResult={handleResult}
            stats={{ dumps: data.dumps.length, pendingTasks, toCollect: money.collectPending }}
          />
          <p className="mt-3 px-1 text-center text-xs leading-relaxed text-slate-500">
            A hobby project, completely free for everyone — no accounts, no paywalls. Your dumps never leave this device unless you export them.
          </p>
        </div>

        <section ref={workspaceRef} className="glass-card rise-in scroll-mt-24 rounded-3xl p-5 sm:p-6" aria-label="Action workspace">
          {/* live result header */}
          <div className="rounded-2xl bg-[#f4f8f5] border border-emerald-950/10 px-4 py-3.5">
            {latestDump ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="min-w-0 flex-1 truncate text-[15px] font-bold text-[#052e16]" title={latestDump.summary}>
                  {latestDump.summary}
                </p>
                <span className="flex flex-wrap gap-1.5">
                  {(latestDump.detected_languages || []).map((l) => (
                    <span key={l} className="rounded-full bg-[#052e16] px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">{l}</span>
                  ))}
                </span>
                <span className="flex gap-2">
                  <SmallButton onClick={copyAll}>Copy All</SmallButton>
                  <SmallButton href={whatsappShareUrl(shareText)}>Share on WhatsApp</SmallButton>
                </span>
              </div>
            ) : (
              <p className="text-sm font-semibold text-slate-500">Your latest AI summary, languages and quick actions will appear here after the first dump.</p>
            )}
          </div>

          {toast && (
            <div role="status" className="mt-4 rounded-2xl border border-emerald-600/35 bg-emerald-50 px-4 py-3 text-sm font-semibold text-[#064e3b]">
              {toast}
            </div>
          )}

          <div className="mt-5 grid grid-cols-4 gap-1.5 rounded-2xl bg-[#f4f8f5] p-1.5 border border-emerald-950/10" role="tablist" aria-label="Workspace tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`min-w-0 whitespace-nowrap rounded-xl px-1.5 py-2.5 text-[11px] font-bold transition sm:text-sm ${
                  tab === t.id ? "bg-[#052e16] text-white shadow" : "text-slate-600 border border-transparent hover:text-[#052e16]"
                }`}
              >
                {t.label}<span className="hidden min-[430px]:inline"> ({tabCount[t.id]})</span>
              </button>
            ))}
          </div>

          <div className="mt-5 min-h-56">
            {tab === "tasks" && (
              <div className="space-y-2.5">
                {data.tasks.length === 0 && (
                  <EmptyState title="No tasks yet" hint="Record or tap a sample chip and BOLOS will pull out your to-dos here." />
                )}
                {data.tasks.map((task) => (
                  <div key={task.id} className={`flex items-start gap-3 rounded-2xl border border-emerald-950/10 bg-[#f4f8f5] p-3.5 ${task.done ? "opacity-60" : ""}`}>
                    <button
                      type="button"
                      aria-label={task.done ? "Mark task pending" : "Mark task done"}
                      onClick={() => persist(toggleTaskDone(data, task.id))}
                      className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-sm font-black ${
                        task.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-400 text-transparent hover:border-emerald-600"
                      }`}
                    >
                      ✓
                    </button>
                    <div className="min-w-0 flex-1">
                      {editingId === task.id ? (
                        <div className="flex gap-2">
                          <input
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") { persist(editTask(data, task.id, draftTitle.trim() || task.title)); setEditingId(null); }
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="min-w-0 flex-1 rounded-lg border border-emerald-500 bg-white px-3 py-2 text-base text-slate-800 focus:outline-none"
                            autoFocus
                          />
                          <SmallButton onClick={() => { persist(editTask(data, task.id, draftTitle.trim() || task.title)); setEditingId(null); }}>Save</SmallButton>
                          <SmallButton onClick={() => setEditingId(null)}>Cancel</SmallButton>
                        </div>
                      ) : (
                        <>
                          <p className={`text-[15px] font-semibold leading-snug text-slate-800 ${task.done ? "line-through" : ""}`}>{task.title}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium}`}>{task.priority}</span>
                            {task.due_hint && <span className="rounded-full border border-emerald-950/15 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">{task.due_hint}</span>}
                          </div>
                        </>
                      )}
                    </div>
                    {editingId !== task.id && (
                      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:justify-end">
                        <SmallButton href={buildCalendarUrl(task)}>Google Calendar</SmallButton>
                        <SmallButton onClick={() => { setEditingId(task.id); setDraftTitle(task.title); }}>Edit</SmallButton>
                        <SmallButton danger onClick={() => persist(deleteTask(data, task.id))}>Delete</SmallButton>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === "money" && (
              <div>
                <div className="grid grid-cols-3 gap-3">
                  <MoneyCard label="Spent" value={money.spent} tone="text-slate-800" />
                  <MoneyCard label="To Collect" value={money.collectPending} tone="text-emerald-600" />
                  <MoneyCard label="To Pay" value={money.payPending} tone="text-amber-600" />
                </div>
                <div className="mt-4 space-y-2.5">
                  {data.expenses.length === 0 && (
                    <EmptyState title="No money entries yet" hint='Try a sample above, or say: "Rohan se 500 lene hain, canteen me 120 kharch kiye."' />
                  )}
                  {data.expenses.map((e) => (
                    <ExpenseRow
                      key={e.id}
                      expense={e}
                      onToggleSettled={() => persist(toggleExpenseSettled(data, e.id))}
                      onDelete={() => persist(deleteExpense(data, e.id))}
                    />
                  ))}
                </div>
              </div>
            )}

            {tab === "notes" && (
              <div>
                <div className="flex flex-wrap gap-2">
                  <SmallButton onClick={copyAll}>Copy Summary</SmallButton>
                  <SmallButton href={whatsappShareUrl(shareText)}>Share on WhatsApp</SmallButton>
                </div>
                <div className="mt-4 space-y-2.5">
                  {data.notes.length === 0 && (
                    <EmptyState title="No notes yet" hint="Ideas and longer thoughts from your dumps will be cleaned up and listed here." />
                  )}
                  {data.notes.map((n) => (
                    <div key={n.id} className="flex items-start gap-3 rounded-2xl border border-emerald-950/10 bg-[#f4f8f5] p-3.5">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                      <p className="min-w-0 flex-1 text-[15px] leading-relaxed text-slate-800">{n.text}</p>
                      <SmallButton danger onClick={() => persist(deleteNote(data, n.id))}>Delete</SmallButton>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "transcript" && (
              <div className="space-y-4">
                {data.dumps.length === 0 && (
                  <EmptyState title="No transcripts yet" hint="Your cleaned transcripts and detected languages will appear here after the first dump." />
                )}
                {data.dumps.map((d) => (
                  <article key={d.id} className="rounded-2xl border border-emerald-950/10 bg-[#f4f8f5] p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-[#052e16]">{fmtDate(d.createdAt)}</span>
                      <span className="rounded-full border border-emerald-600/30 bg-emerald-50 px-2 py-0.5 font-bold text-[#064e3b]">
                        {d.source === "mic" ? "Live mic" : d.source === "upload" ? "Upload" : "Text"}
                      </span>
                      {d.durationSec > 0 && <span>Duration {fmtClock(d.durationSec)}</span>}
                      {d.processingMs > 0 && <span>Analyzed in {(d.processingMs / 1000).toFixed(1)}s</span>}
                    </div>
                    {d.detected_languages?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {d.detected_languages.map((l) => (
                          <span key={l} className="rounded-full bg-[#052e16] px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">{l}</span>
                        ))}
                      </div>
                    )}
                    <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{d.transcript || "No transcript was returned for this dump."}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ---------- transformation showcase ---------- */}
      <section className="mt-16" aria-label="Example transformation">
        <p className="text-center text-xs font-black tracking-[0.3em] text-emerald-700">MESSY HINGLISH → CLEAN ACTION</p>
        <h2 className="mt-2 text-center font-display text-3xl font-extrabold text-[#052e16] sm:text-4xl">Watch the chaos become a plan</h2>
        <div className="relative mt-8 grid gap-5 md:grid-cols-2 md:gap-14">
          <div className="hidden md:flex absolute left-1/2 top-1/2 z-10 h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#052e16] text-white shadow-lg" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>
          </div>
          <div className="rounded-3xl bg-[#052e16] p-6 text-white shadow-[0_24px_50px_rgba(5,46,22,0.35)] sm:p-7">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black tracking-[0.24em] text-emerald-300">YOU SAY (MESSY)</span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-emerald-100">Voice note · 0:24</span>
            </div>
            <div className="mt-5 flex h-10 items-center gap-[3px]" aria-hidden="true">
              {[18, 30, 12, 26, 38, 16, 30, 22, 40, 14, 28, 34, 18, 26, 12, 32, 22, 38, 16, 28, 24, 12, 30, 18].map((h, i) => (
                <span key={i} className="w-[5px] rounded-full bg-emerald-400/80" style={{ height: `${h}px` }} />
              ))}
            </div>
            <p className="mt-5 text-lg italic leading-relaxed text-emerald-50">
              &ldquo;Kal subah 8 baje Rohan se 500 lene hain, canteen me 120 kharch kiye, aur bhai ko 300 dene hain. Shaam ko gym jana hai.&rdquo;
            </p>
          </div>
          <div className="rounded-3xl border-2 border-[#052e16] bg-white p-6 shadow-[0_24px_50px_rgba(5,46,22,0.12)] sm:p-7">
            <span className="text-[11px] font-black tracking-[0.24em] text-emerald-600">BOLOS CREATES (CLEAN)</span>
            <ul className="mt-4 space-y-2.5 text-[15px]">
              <li className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3.5 py-2.5">
                <span className="font-semibold text-slate-800">Gym jana hai</span>
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">Today evening</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3.5 py-2.5">
                <span className="font-semibold text-slate-800">Collect from Rohan</span>
                <span className="font-black text-emerald-600">+₹500</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3.5 py-2.5">
                <span className="font-semibold text-slate-800">Canteen expense</span>
                <span className="font-black text-slate-800">−₹120</span>
              </li>
              <li className="flex items-center justify-between gap-3 rounded-xl bg-[#f4f8f5] px-3.5 py-2.5">
                <span className="font-semibold text-slate-800">Pay bhai</span>
                <span className="font-black text-amber-600">−₹300</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section className="mt-16" aria-label="How BOLOS works">
        <h2 className="text-center font-display text-3xl font-extrabold text-[#052e16] sm:text-4xl">How it works</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            { n: "01", t: "Speak Naturally", b: "Record live, upload a forwarded WhatsApp .ogg/.opus note, or type quietly in class. Hindi, Hinglish and English code-switching are all welcome." },
            { n: "02", t: "PimpleAi Audio Brain", b: "PimpleAi hears Indian accents natively and understands context in seconds — “lene hain” (to collect) versus “dene hain” (to pay), deadlines, names and amounts." },
            { n: "03", t: "Take Action", b: "Tick off tasks, add them to Google Calendar, send WhatsApp payment reminders for udhar, or export everything as JSON/CSV backup." },
          ].map((s) => (
            <article key={s.n} className="glass-card rise-in rounded-3xl p-6">
              <div className="font-display text-4xl font-extrabold text-emerald-500/50">{s.n}</div>
              <h3 className="mt-3 text-xl font-bold text-[#052e16]">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{s.b}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- privacy banner ---------- */}
      <section className="relative mt-16 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#052e16] to-[#064e3b] px-6 py-10 text-center shadow-[0_30px_70px_rgba(5,46,22,0.35)] sm:px-12" aria-label="Privacy guarantee">
        <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/10 border border-emerald-300/30 text-emerald-300">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l7 3v5c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V6l7-3Z" />
            <path d="m9.2 11.6 2 2 3.6-3.8" />
          </svg>
        </div>
        <h2 className="relative mt-5 font-display text-3xl font-extrabold text-white sm:text-4xl">Private by design. Zero storage.</h2>
        <p className="relative mx-auto mt-3 max-w-2xl leading-relaxed text-emerald-50/85">
          Your audio buffer is discarded the moment AI processing finishes — BOLOS servers never store
          your voice. Tasks, udhar and notes live only in your own browser (localStorage), ready to
          export as JSON or CSV whenever you want a backup.
        </p>
      </section>

      {/* ---------- founder spotlight ---------- */}
      <section className="glass-card mt-16 flex flex-col items-center gap-6 rounded-[2rem] p-8 text-center sm:flex-row sm:text-left" aria-label="Founder spotlight">
        <div className="grid h-24 w-24 shrink-0 place-items-center rounded-[1.75rem] bg-[#052e16] font-display text-3xl font-extrabold text-emerald-300 shadow-lg" aria-hidden="true">
          AD
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black tracking-[0.28em] text-emerald-600">MEET THE BUILDER</p>
          <h2 className="mt-1.5 font-display text-3xl font-extrabold text-[#052e16]">Ansh Dhameliya</h2>
          <p className="mt-1 font-semibold text-slate-600">Solo Web Designer &amp; Full-Stack Builder (India)</p>
          <p className="mx-auto mt-2 max-w-xl text-[15px] leading-relaxed text-slate-500 sm:mx-0">
            Independent builder crafting fast, practical, zero-bloat web apps and AI tools from scratch.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2.5 sm:items-end">
          <Link href="/about" className="rounded-2xl bg-[#052e16] px-7 py-3.5 text-center font-bold text-white transition hover:bg-[#064e3b]">
            Meet the Founder
          </Link>
          <a
            href="https://github.com/anshdhameliya44-netizen"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border-2 border-[#052e16] px-7 py-3 text-center font-bold text-[#052e16] transition hover:bg-[#f4f8f5]"
          >
            GitHub Profile
          </a>
        </div>
      </section>
    </div>
  );
}

function EmptyState({ title, hint }) {
  return (
    <div className="rounded-2xl border border-dashed border-emerald-600/35 bg-white px-5 py-10 text-center">
      <p className="font-bold text-[#052e16]">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">{hint}</p>
    </div>
  );
}

function MoneyCard({ label, value, tone }) {
  return (
    <div className="rounded-2xl border border-emerald-950/10 bg-white px-3 py-3.5 text-center shadow-sm">
      <div className={`text-base font-black tabular-nums sm:text-lg ${tone}`}>{formatINR(value)}</div>
      <div className="mt-0.5 text-[10px] font-bold tracking-wider text-slate-500">{label.toUpperCase()}</div>
    </div>
  );
}

export function ExpenseRow({ expense: e, onToggleSettled, onDelete, showDate = false }) {
  const meta = EXPENSE_META[e.type] || EXPENSE_META.spent;
  return (
    <div className={`flex items-start gap-3 rounded-2xl border border-emerald-950/10 bg-[#f4f8f5] p-3.5 ${e.settled ? "opacity-60" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className={`text-base font-black tabular-nums ${meta.cls}`}>{meta.sign}{formatINR(e.amount_inr)}</span>
          <span className="rounded-full border border-emerald-950/12 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">{meta.label}</span>
          {e.settled && <span className="rounded-full border border-emerald-500/50 bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">Settled</span>}
          {showDate && <span className="text-[11px] text-slate-400">{fmtDate(e.createdAt)}</span>}
        </div>
        <p className="mt-1 text-[15px] font-semibold leading-snug text-slate-800">{e.person_or_item}</p>
        {e.note && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{e.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:justify-end">
        {e.type === "collect" && !e.settled && <SmallButton href={whatsappReminderUrl(e)}>WhatsApp Reminder</SmallButton>}
        <SmallButton onClick={onToggleSettled}>{e.settled ? "Undo Settled" : "Mark Settled"}</SmallButton>
        <SmallButton danger onClick={onDelete}>Delete</SmallButton>
      </div>
    </div>
  );
}

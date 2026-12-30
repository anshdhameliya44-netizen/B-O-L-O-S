// BOLOS local storage layer (browser only).
// Single source of truth for dumps, tasks, expenses and notes.
// Everything lives in localStorage; JSON/CSV export is handled here too.

export const STORAGE_KEY = "bolos.v1.data";

export function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const EMPTY = () => ({ dumps: [], tasks: [], expenses: [], notes: [] });

function normalize(parsed) {
  const base = EMPTY();
  if (!parsed || typeof parsed !== "object") return base;
  for (const k of ["dumps", "tasks", "expenses", "notes"]) {
    if (Array.isArray(parsed[k])) base[k] = parsed[k];
  }
  return base;
}

export function loadData() {
  if (typeof window === "undefined") return EMPTY();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY();
    return normalize(JSON.parse(raw));
  } catch {
    return EMPTY();
  }
}

export function saveData(data) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(data)));
  } catch {
    // storage full or unavailable; app keeps working in-memory for the session
  }
}

// Append one processed dump and fan its items out into the workspace lists.
export function appendDump(data, result, meta = {}) {
  const dumpId = uid();
  const now = new Date().toISOString();
  const dump = {
    id: dumpId,
    createdAt: now,
    source: meta.source || "text",
    durationSec: typeof meta.durationSec === "number" ? meta.durationSec : 0,
    processingMs: typeof meta.processingMs === "number" ? meta.processingMs : 0,
    fileName: meta.fileName || "",
    summary: result.summary || "",
    detected_languages: Array.isArray(result.detected_languages) ? result.detected_languages : [],
    transcript: result.transcript || "",
  };
  const tasks = (result.tasks || []).map((t) => ({
    id: uid(),
    dumpId,
    title: String(t.title || "Untitled task"),
    priority: ["High", "Medium", "Low"].includes(t.priority) ? t.priority : "Medium",
    due_hint: String(t.due_hint || ""),
    done: false,
    createdAt: now,
  }));
  const expenses = (result.expenses || []).map((e) => ({
    id: uid(),
    dumpId,
    type: ["spent", "collect", "pay"].includes(e.type) ? e.type : "spent",
    person_or_item: String(e.person_or_item || "Item"),
    amount_inr: Math.abs(Number(e.amount_inr) || 0),
    note: String(e.note || ""),
    settled: false,
    createdAt: now,
  }));
  const notes = (result.notes || []).map((n) => ({
    id: uid(),
    dumpId,
    text: String(n),
    createdAt: now,
  }));
  return {
    dumps: [dump, ...data.dumps],
    tasks: [...tasks, ...data.tasks],
    expenses: [...expenses, ...data.expenses],
    notes: [...notes, ...data.notes],
  };
}

export function toggleTaskDone(data, id) {
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) };
}

export function editTask(data, id, title) {
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, title } : t)) };
}

export function deleteTask(data, id) {
  return { ...data, tasks: data.tasks.filter((t) => t.id !== id) };
}

export function toggleExpenseSettled(data, id) {
  return { ...data, expenses: data.expenses.map((e) => (e.id === id ? { ...e, settled: !e.settled } : e)) };
}

export function deleteExpense(data, id) {
  return { ...data, expenses: data.expenses.filter((e) => e.id !== id) };
}

export function deleteNote(data, id) {
  return { ...data, notes: data.notes.filter((n) => n.id !== id) };
}

export function deleteDump(data, dumpId) {
  return {
    dumps: data.dumps.filter((d) => d.id !== dumpId),
    tasks: data.tasks.filter((t) => t.dumpId !== dumpId),
    expenses: data.expenses.filter((e) => e.id !== undefined && e.dumpId !== dumpId),
    notes: data.notes.filter((n) => n.dumpId !== dumpId),
  };
}

export function totals(data) {
  let spent = 0, collectPending = 0, payPending = 0;
  for (const e of data.expenses) {
    if (e.type === "spent") spent += e.amount_inr;
    else if (e.type === "collect" && !e.settled) collectPending += e.amount_inr;
    else if (e.type === "pay" && !e.settled) payPending += e.amount_inr;
  }
  return { spent, collectPending, payPending };
}

export function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

// ---------- Google Calendar deep link ----------
function pad2(n) {
  return String(n).padStart(2, "0");
}
function fmtCalDate(d) {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;
}
export function buildCalendarUrl(task) {
  const start = new Date();
  start.setSeconds(0, 0);
  const hint = String(task.due_hint || "").toLowerCase();
  if (/tomorrow|kal/.test(hint)) start.setDate(start.getDate() + 1);
  const timeMatch = String(task.due_hint || "").match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  let hour = 9, minute = 0;
  if (timeMatch) {
    hour = parseInt(timeMatch[1], 10);
    minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const meridiem = (timeMatch[3] || "").toLowerCase();
    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    if (hour > 23) hour = 9;
  }
  start.setHours(hour, minute, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: task.title || "BOLOS task",
    dates: `${fmtCalDate(start)}/${fmtCalDate(end)}`,
    details: task.due_hint ? `Due hint: ${task.due_hint}` : "Created with BOLOS",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// ---------- WhatsApp helpers ----------
export function whatsappReminderUrl(expense) {
  const amount = formatINR(expense.amount_inr);
  const msg =
    expense.type === "collect"
      ? `Hi ${expense.person_or_item}, kindly return ${amount}${expense.note ? ` (${expense.note})` : ""} when possible. Thanks!`
      : `Hi ${expense.person_or_item}, ${amount} is pending from my side${expense.note ? ` (${expense.note})` : ""}. Will settle shortly.`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function whatsappShareUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// ---------- export / backup ----------
function downloadBlob(content, filename, mime) {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}

function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}

export function exportJSON(data) {
  downloadBlob(JSON.stringify(data, null, 2), `bolos-backup-${stamp()}.json`, "application/json");
}

function csvCell(v) {
  const s = String(v == null ? "" : v).replace(/"/g, '""');
  return `"${s}"`;
}

export function exportCSV(data) {
  const rows = [["dump_date", "category", "title_or_item", "amount_inr", "detail", "status"]];
  const dumpDate = (id) => {
    const d = data.dumps.find((x) => x.id === id);
    return d ? d.createdAt : "";
  };
  for (const t of data.tasks) {
    rows.push([dumpDate(t.dumpId), "task", t.title, "", `${t.priority}${t.due_hint ? " · " + t.due_hint : ""}`, t.done ? "done" : "pending"]);
  }
  for (const e of data.expenses) {
    rows.push([dumpDate(e.dumpId), `expense:${e.type}`, e.person_or_item, e.amount_inr, e.note || "", e.settled ? "settled" : "open"]);
  }
  for (const n of data.notes) {
    rows.push([dumpDate(n.dumpId), "note", n.text, "", "", ""]);
  }
  for (const d of data.dumps) {
    rows.push([d.createdAt, "dump", d.summary, "", d.transcript, d.detected_languages.join(" | ")]);
  }
  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
  downloadBlob(csv, `bolos-export-${stamp()}.csv`, "text/csv;charset=utf-8");
}

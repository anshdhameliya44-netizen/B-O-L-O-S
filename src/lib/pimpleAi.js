// BOLOS server-side AI analyzer.
// Uses the official @google/genai SDK with a strict JSON schema and a
// model fallback chain. Audio is sent as inlineData so PimpleAi hears
// Hinglish / Hindi / English code-switching natively.
// If no API key is configured (or every model fails) and the input is text,
// an offline rule-based Hinglish parser is used so the app still works.
import { GoogleGenAI, Type } from "@google/genai";

const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
];

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    detected_languages: { type: Type.ARRAY, items: { type: Type.STRING } },
    transcript: { type: Type.STRING },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
          due_hint: { type: Type.STRING },
        },
        required: ["title", "priority", "due_hint"],
      },
    },
    expenses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ["spent", "collect", "pay"] },
          person_or_item: { type: Type.STRING },
          amount_inr: { type: Type.NUMBER },
          note: { type: Type.STRING },
        },
        required: ["type", "person_or_item", "amount_inr", "note"],
      },
    },
    notes: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["summary", "detected_languages", "transcript", "tasks", "expenses", "notes"],
};

const PROMPT = [
  "You are BOLOS, an expert Hinglish speech-to-action organizer for Indian users.",
  "Listen to the audio (or read the text) carefully. It may mix Hindi, Hinglish and English.",
  "Return ONLY strict JSON matching the schema:",
  "- summary: one crisp English sentence summarizing the whole brain dump.",
  "- detected_languages: list every language actually heard, e.g. [\"Hinglish\",\"Hindi\",\"English\"].",
  "- transcript: cleaned readable transcript in the original language mix (do not translate away Hinglish).",
  "- tasks: every actionable to-do. priority is High/Medium/Low. due_hint is a short hint like \"Tomorrow 8:00 AM\" or \"Today\" or \"\".",
  "- expenses: every money mention in INR as a plain number (no commas, no currency symbol).",
  "  type \"spent\" for money already spent (\"canteen me 120 kharch kiye\" -> spent, item canteen, 120).",
  "  type \"collect\" for money to receive from someone (\"Rohan se 500 lene hain\" -> collect, person Rohan, 500).",
  "  type \"pay\" for money to give someone (\"bhai ko 300 dene hain\" -> pay, person bhai, 300).",
  "  person_or_item is the person or thing involved. note is a short context note or empty string.",
  "- notes: clean structured idea/note bullets in English, one string per note. Empty array if none.",
  "If something is unclear, make your best sensible interpretation. Never invent amounts that were not spoken.",
].join("\n");

function normalizeResult(raw, fallbackTranscript) {
  const r = raw && typeof raw === "object" ? raw : {};
  const num = (v) => {
    const n = Number(String(v == null ? "" : v).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? Math.abs(n) : 0;
  };
  return {
    summary: String(r.summary || "").trim(),
    detected_languages: Array.isArray(r.detected_languages) ? r.detected_languages.map(String) : [],
    transcript: String(r.transcript || fallbackTranscript || "").trim(),
    tasks: (Array.isArray(r.tasks) ? r.tasks : [])
      .filter((t) => t && String(t.title || "").trim())
      .map((t) => ({
        title: String(t.title).trim(),
        priority: ["High", "Medium", "Low"].includes(t.priority) ? t.priority : "Medium",
        due_hint: String(t.due_hint || "").trim(),
      })),
    expenses: (Array.isArray(r.expenses) ? r.expenses : [])
      .filter((e) => e && num(e.amount_inr) > 0)
      .map((e) => ({
        type: ["spent", "collect", "pay"].includes(e.type) ? e.type : "spent",
        person_or_item: String(e.person_or_item || "Item").trim(),
        amount_inr: num(e.amount_inr),
        note: String(e.note || "").trim(),
      })),
    notes: (Array.isArray(r.notes) ? r.notes : []).map((n) => String(n).trim()).filter(Boolean),
  };
}

// ---------- offline Hinglish parser (text input, no API key needed) ----------
const HINGLISH_WORDS = ["hai", "hain", "ka", "ki", "ke", "aur", "mera", "meri", "chahiye", "karna", "lena", "dena", "kal", "aaj", "kab", "bhai", "yar", "yaar", "bahut", "abhi", "pehle"];
function cleanItem(s) {
  return String(s || "")
    .replace(/^(aur|and|then|phir|fir)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}
function lastWords(s, n) {
  const w = String(s || "").trim().split(/\s+/).filter(Boolean);
  return w.slice(-n).join(" ");
}
const PERSON_STOP = new Set(["kal", "aaj", "subah", "shaam", "sham", "raat", "dopahar", "baje", "bajkar", "bajke", "am", "pm", "ko", "se", "aur", "and", "phir", "fir", "mere", "mera", "meri", "apne", "apna", "tumhe", "tumko"]);
function cleanPerson(s) {
  const toks = String(s || "")
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097F]+/i)
    .filter(Boolean)
    .filter((w) => !/^\d+$/.test(w) && !PERSON_STOP.has(w));
  return cleanItem(toks.slice(-2).join(" ") || "Person");
}
export function localFallbackExtract(text) {
  const raw = String(text || "").trim();
  const sentences = raw.split(/(?<=[.!?\n])\s+/).map((s) => s.trim()).filter(Boolean);
  const clauses = raw.split(/(?<=[.!?\n])\s+|[,;]\s+/).map((s) => s.trim()).filter(Boolean);
  const lower = raw.toLowerCase();
  const detected = [];
  if (/[\u0900-\u097F]/.test(raw)) detected.push("Hindi");
  const hasHinglish = HINGLISH_WORDS.some((w) => new RegExp(`\\b${w}\\b`).test(lower));
  const hasEnglish = /\b(the|and|to|for|with|tomorrow|today|please|remind|call|send)\b/i.test(raw);
  if (hasHinglish && hasEnglish) detected.push("Hinglish", "English");
  else if (hasHinglish) detected.push("Hinglish");
  else if (hasEnglish) detected.push("English");
  if (detected.length === 0) detected.push("English");

  const tasks = [];
  const expenses = [];
  const notes = [];
  const usedAsExpense = new Set();

  clauses.forEach((sentence, idx) => {
    const s = sentence.toLowerCase();
    let matchedExpense = false;
    // collect: "Rohan se 500 lene hain" / "X se rs 500 lena hai"
    let m = s.match(/(.+?)\s+se\s+(?:rs\.?\s*)?(\d[\d,]*)\s*(?:rupees?|rs\.?)?\s*(?:lene|lena|wapas|waapis|milne)/);
    if (m) {
      expenses.push({ type: "collect", person_or_item: cleanPerson(m[1]), amount_inr: Number(m[2].replace(/,/g, "")), note: sentence });
      matchedExpense = true;
    }
    // pay: "bhai ko 300 dene hain" / "X ko rs 300 bhej dena"
    if (!matchedExpense) {
      m = s.match(/(.+?)\s+ko\s+(?:rs\.?\s*)?(\d[\d,]*)\s*(?:rupees?|rs\.?)?\s*(?:dene|dena|bhej|diya)/);
      if (m) {
        expenses.push({ type: "pay", person_or_item: cleanPerson(m[1]), amount_inr: Number(m[2].replace(/,/g, "")), note: sentence });
        matchedExpense = true;
      }
    }
    // spent: "canteen me 120 kharch kiye" / "120 kharch hue shopping pe"
    if (!matchedExpense) {
      m = s.match(/(?:rs\.?\s*)?(\d[\d,]*)\s*(?:kharach|kharch|spent|kharcha)/);
      if (m) {
        const before = s.slice(0, m.index).trim();
        let item = cleanItem(lastWords(before.replace(/\b(me|pe|par|on|in)\b/g, ""), 4) || "Expense");
        if (!item || ["aur", "expense", "hua", "hue"].includes(item.toLowerCase())) {
          const after = s.slice(m.index + m[0].length).replace(/\b(hue|hua|kiye|kiya|gaye)\b/g, "").trim();
          item = cleanItem(lastWords(after, 3) || "Expense");
        }
        expenses.push({ type: "spent", person_or_item: item === "" ? "Expense" : item, amount_inr: Number(m[1].replace(/,/g, "")), note: sentence });
        matchedExpense = true;
      }
    }
    if (matchedExpense) usedAsExpense.add(idx);

    const isTaskLike = /\b(karna|karna hai|karni hai|chahiye|lena hai|dena hai|bhejna|call kar|yaad|remind|tomorrow|kal|aaj|today|padhna|kharidna|banana|fix|jana hai|jaana hai|milna hai|uthna hai)\b/i.test(s);
    if (isTaskLike && !matchedExpense) {
      const priority = /urgent|important|bahut zaruri|asap/i.test(s) ? "High" : /kal|tomorrow/i.test(s) ? "Medium" : "Low";
      let due = "";
      const timeM = sentence.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
      const wdMatch = s.match(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
      if (/kal|tomorrow/i.test(s)) due = `Tomorrow${timeM ? " " + timeM[1].toUpperCase() : ""}`;
      else if (/aaj|today/i.test(s)) due = `Today${timeM ? " " + timeM[1].toUpperCase() : ""}`;
      else if (wdMatch) due = wdMatch[1][0].toUpperCase() + wdMatch[1].slice(1).toLowerCase();
      else if (timeM) due = timeM[1].toUpperCase();
      tasks.push({ title: cleanItem(sentence.replace(/\s+/g, " ")).slice(0, 110), priority, due_hint: due });
    }
  });

  clauses.forEach((sentence, idx) => {
    if (usedAsExpense.has(idx)) return;
    if (tasks.some((t) => t.title && sentence.toLowerCase().startsWith(t.title.slice(0, 24).toLowerCase()))) return;
    if (sentence.length > 3) notes.push(cleanItem(sentence).slice(0, 200));
  });

  const summary = sentences[0]
    ? cleanItem(sentences[0]).slice(0, 160)
    : "Brain dump captured.";
  return normalizeResult({ summary, detected_languages: detected, transcript: raw, tasks, expenses, notes }, raw);
}

// ---------- PimpleAi path with model fallback ----------
export async function analyzeVoice({ audioBase64 = null, mimeType = null, text = null }) {
  const apiKey = process.env.PIMPLEAI_API_KEY || process.env.GEMINI_API_KEY;
  const hasText = typeof text === "string" && text.trim().length > 0;

  if (!apiKey) {
    if (hasText) return localFallbackExtract(text);
    const err = new Error("PIMPLEAI_API_KEY is not configured on the server. Add your PimpleAi key to .env.local to analyze audio, or use Text Brain Dump mode.");
    err.code = "NO_API_KEY";
    throw err;
  }

  const client = new GoogleGenAI({ apiKey });
  const parts = [{ text: PROMPT }];
  if (audioBase64) {
    parts.push({ inlineData: { mimeType: mimeType || "audio/webm", data: audioBase64 } });
  } else if (hasText) {
    parts.push({ text: `Brain dump text:\n"""${text.trim()}"""` });
  } else {
    const err = new Error("No audio or text provided.");
    err.code = "EMPTY_INPUT";
    throw err;
  }

  let lastError = null;
  for (const model of MODELS) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          abortSignal: AbortSignal.timeout(25000),
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      });
      const textOut = response && typeof response.text === "string" ? response.text : "";
      const cleaned = textOut.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      return normalizeResult(JSON.parse(cleaned), hasText ? text : "");
    } catch (e) {
      lastError = e;
    }
  }

  if (hasText) return localFallbackExtract(text);
  const err = new Error(
    `AI analysis failed on all models. ${lastError ? lastError.message || String(lastError) : ""}`.trim()
  );
  err.code = "AI_FAILED";
  throw err;
}

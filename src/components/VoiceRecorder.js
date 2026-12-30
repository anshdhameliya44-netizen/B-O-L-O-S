"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatINR } from "@/lib/storage";

const MAX_SECONDS = 180;
const MAX_BYTES = 4 * 1024 * 1024;

const SAMPLES = [
  {
    label: "Try Sample 1: Gym + Udhar",
    text: "Kal subah 8 baje maths padhna hai, canteen me 120 kharch kiye, aur Rohan se 500 lene hain. Shaam ko gym jana hai.",
  },
  {
    label: "Try Sample 2: College + Expense",
    text: "Aaj raat ko Ansh ko call karna hai project ke baare me. Mom ko 1000 dene hain bijli bill ke liye, aur hostel pe 2500 kharch hue.",
  },
  {
    label: "Try Sample 3: Work + Ideas",
    text: "Friday ko client meeting hai 3 baje, presentation ready karni hai. Idea: weekend trip Lonavala ke liye plan karte hain, Saturday ko car book karni hai.",
  },
];

const IDLE_PROMPTS = [
  "Kal subah 8 baje maths padhna hai, canteen me 120 kharch kiye, aur Rohan se 500 lene hain",
  "Rohan ko call karna hai project ke baare me, aur bhai ko 300 dene hain",
  "Shaam ko gym jana hai, kal exam hai subah 9 baje, notes ready karne hain",
];

function fmtClock(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c)) return c;
    } catch {
      /* keep trying */
    }
  }
  return "";
}

function mimeLabel(mime) {
  if (!mime) return "voice note";
  if (mime.includes("mp4")) return "voice.m4a";
  if (mime.includes("ogg")) return "voice.ogg";
  if (mime.includes("wav")) return "voice.wav";
  return "voice.webm";
}

function MicIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="12" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5" />
    </svg>
  );
}
function UploadIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16.5V4m0 0L7 9m5-5 5 5" />
      <path d="M4 20h16" />
    </svg>
  );
}
function TextIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 5h14M5 10h14M5 15h9" />
    </svg>
  );
}

export default function VoiceRecorder({ onResult, disabled = false, stats = null }) {
  const [mode, setMode] = useState("mic");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);

  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(0);
  const timerRef = useRef(0);
  const startRef = useRef(0);
  const elapsedRef = useRef(0);
  const fileInputRef = useRef(null);

  // rotate the standby example prompt while idle in mic mode
  useEffect(() => {
    if (mode !== "mic" || recording) return;
    const t = setInterval(() => setPromptIdx((i) => (i + 1) % IDLE_PROMPTS.length), 3400);
    return () => clearInterval(t);
  }, [mode, recording]);

  const cleanupCapture = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    window.clearInterval(timerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    const c = canvasRef.current;
    if (c) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }, []);

  useEffect(() => cleanupCapture, [cleanupCapture]);

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext("2d");
    const data = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      if (!analyserRef.current) return;
      analyser.getByteTimeDomainData(data);
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      const bars = 48;
      const step = Math.max(1, Math.floor(data.length / bars));
      ctx.fillStyle = "#059669";
      for (let i = 0; i < bars; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += Math.abs(data[i * step + j] - 128);
        const avg = sum / step / 128;
        const h = Math.max(3, avg * height * 2.2);
        const x = (i / bars) * width;
        ctx.fillRect(x + 1, (height - h) / 2, Math.max(2, width / bars - 3), h);
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    draw();
  }, []);

  const postToApi = useCallback(async (body, isFormData) => {
    const res = await fetch("/api/process-voice", {
      method: "POST",
      body: isFormData ? body : JSON.stringify(body),
      headers: isFormData ? undefined : { "Content-Type": "application/json" },
    });
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status}). Please try again.`);
    }
    return data;
  }, []);

  const submitAudio = useCallback(
    async (blob, mimeType, durationSec, source, name = "") => {
      setProcessing(true);
      setError("");
      const startedAt = Date.now();
      try {
        const form = new FormData();
        form.append("audio", blob, name || mimeLabel(mimeType));
        form.append("mimeType", mimeType || blob.type || "audio/webm");
        const data = await postToApi(form, true);
        onResult(data.result, {
          source,
          durationSec: Math.round(durationSec || 0),
          processingMs: data.processingMs || Date.now() - startedAt,
          fileName: name,
        });
      } catch (e) {
        setError(e.message || "Something went wrong while analyzing your voice note.");
      } finally {
        setProcessing(false);
      }
    },
    [onResult, postToApi]
  );

  const submitTextValue = useCallback(
    async (value) => {
      const v = String(value || "").trim();
      if (!v) {
        setError("Type your brain dump first, or tap a sample below to try it.");
        return;
      }
      setProcessing(true);
      setError("");
      const startedAt = Date.now();
      try {
        const data = await postToApi({ text: v }, false);
        onResult(data.result, {
          source: "text",
          durationSec: 0,
          processingMs: data.processingMs || Date.now() - startedAt,
        });
        setText("");
      } catch (e) {
        setError(e.message || "Something went wrong while analyzing your text.");
      } finally {
        setProcessing(false);
      }
    },
    [onResult, postToApi]
  );

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
      return;
    }
    cleanupCapture();
    setRecording(false);
  }, [cleanupCapture]);

  const startRecording = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Live recording is not supported in this browser. Use Upload or Text mode instead.");
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microphone permission was denied or no microphone is available. Please allow mic access, or use Upload / Text mode.");
      return;
    }
    streamRef.current = stream;
    chunksRef.current = [];
    const mimeType = pickMimeType();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorderRef.current = rec;
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      const type = rec.mimeType || mimeType || "audio/webm";
      const blob = new Blob(chunksRef.current, { type });
      const dur = elapsedRef.current;
      cleanupCapture();
      setRecording(false);
      recorderRef.current = null;
      if (blob.size === 0) {
        setError("Recording came out empty. Please try again closer to the microphone.");
        return;
      }
      if (blob.size > MAX_BYTES) {
        setError("Recording is larger than 4 MB. Please record a shorter clip (under 3 minutes).");
        return;
      }
      submitAudio(blob, type, dur, "mic", mimeLabel(type));
    };
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        analyserRef.current = an;
        drawWaveform();
      }
    } catch {
      /* waveform is optional */
    }
    elapsedRef.current = 0;
    setElapsed(0);
    rec.start(250);
    setRecording(true);
    startRef.current = Date.now();
    timerRef.current = window.setInterval(() => {
      const sec = Math.floor((Date.now() - startRef.current) / 1000);
      elapsedRef.current = sec;
      setElapsed(sec);
      if (sec >= MAX_SECONDS) stopRecording();
    }, 250);
  }, [cleanupCapture, drawWaveform, stopRecording, submitAudio]);

  const probeDuration = (file) =>
    new Promise((resolve) => {
      try {
        const url = URL.createObjectURL(file);
        const a = new Audio();
        a.preload = "metadata";
        const done = (v) => {
          URL.revokeObjectURL(url);
          resolve(v);
        };
        const timer = setTimeout(() => done(0), 1500);
        a.onloadedmetadata = () => {
          window.clearTimeout(timer);
          done(Number.isFinite(a.duration) ? a.duration : 0);
        };
        a.onerror = () => {
          window.clearTimeout(timer);
          done(0);
        };
        a.src = url;
      } catch {
        resolve(0);
      }
    });

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      setError("");
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. Please upload a voice note under 4 MB (about 2 to 5 minutes).`);
        return;
      }
      setFileName(file.name);
      const mime = file.type || "audio/ogg";
      const dur = await probeDuration(file);
      submitAudio(file, mime, dur, "upload", file.name);
    },
    [submitAudio]
  );

  const runSample = (sample) => {
    setMode("text");
    setText(sample.text);
    submitTextValue(sample.text);
  };

  const busy = processing || disabled;
  const tabs = [
    { id: "mic", label: "Live Mic", icon: <MicIcon /> },
    { id: "upload", label: "Upload Audio", icon: <UploadIcon /> },
    { id: "text", label: "Text Dump", icon: <TextIcon /> },
  ];

  return (
    <section className="rounded-3xl border-2 border-[#052e16] bg-white p-5 shadow-[0_24px_50px_rgba(5,46,22,0.12)] sm:p-6">
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#f4f8f5] p-1.5 border border-emerald-950/10" role="tablist" aria-label="Capture mode">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={mode === t.id}
            onClick={() => { if (recording) stopRecording(); setMode(t.id); setError(""); }}
            className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 py-3 text-[13px] font-bold transition sm:text-sm ${
              mode === t.id ? "bg-[#052e16] text-white shadow" : "text-slate-600 border border-transparent hover:text-[#052e16]"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {mode === "mic" && (
        <div className="mt-5 flex flex-col items-center">
          <div className="relative h-24 w-full overflow-hidden rounded-2xl border border-emerald-950/10 bg-[#f4f8f5]">
            <canvas ref={canvasRef} width="640" height="120" className="absolute inset-0 h-full w-full" aria-label="Live waveform" />
            {!recording && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-4">
                <div className="flex h-10 items-center gap-[3px]" aria-hidden="true">
                  {Array.from({ length: 28 }).map((_, i) => (
                    <span
                      key={i}
                      className="eq-bar w-[5px] rounded-full bg-emerald-500/70"
                      style={{ height: `${10 + ((i * 7) % 22)}px`, animationDelay: `${i * 90}ms`, animationDuration: `${950 + (i % 5) * 160}ms` }}
                    />
                  ))}
                </div>
                <p key={promptIdx} className="rise-in max-w-md text-center text-[13px] italic leading-snug text-slate-500" aria-live="polite">
                  Example: {IDLE_PROMPTS[promptIdx]}
                </p>
              </div>
            )}
          </div>
          <div className="mt-4 text-sm font-bold tracking-widest text-[#052e16]" aria-live="polite">
            {recording ? `${fmtClock(elapsed)} / ${fmtClock(MAX_SECONDS)}` : "Tap record and speak naturally — Hinglish is fine"}
          </div>
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={busy}
            aria-label={recording ? "Stop recording" : "Start recording"}
            className={`mt-4 grid h-24 w-24 place-items-center rounded-full text-white transition disabled:opacity-50 ${
              recording ? "bg-red-600 recording-active" : "bg-[#064e3b] hover:bg-[#052e16] shadow-[0_14px_36px_rgba(6,78,59,0.4)]"
            }`}
          >
            {recording ? <span className="h-8 w-8 rounded-md bg-white" /> : <span className="h-10 w-10 rounded-full bg-white/95" />}
          </button>
          <div className="mt-3 text-xs text-slate-500">{recording ? "Tap again to stop and analyze" : "Max 3 minutes · Chrome/Android: webm · iPhone Safari: mp4"}</div>
        </div>
      )}

      {mode === "upload" && (
        <div className="mt-5">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
            className={`cursor-pointer rounded-3xl border-2 border-dashed px-5 py-10 text-center transition ${
              dragOver ? "border-emerald-500 bg-emerald-50" : "border-emerald-600/35 bg-[#f4f8f5] hover:bg-emerald-50"
            }`}
          >
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[#052e16] text-emerald-300">
              <UploadIcon className="h-7 w-7" />
            </div>
            <p className="font-bold text-[#052e16]">{fileName ? fileName : "Drop a voice note here, or tap to browse"}</p>
            <p className="mt-1.5 text-sm text-slate-500">WhatsApp voice notes and call recordings: .ogg .opus .mp3 .m4a .wav .webm — under 4 MB</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.m4a,.ogg,.opus,.wav,.webm,audio/*"
            className="hidden"
            onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ""; }}
          />
        </div>
      )}

      {mode === "text" && (
        <div className="mt-5">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder="Type your messy brain dump here... example: kal 11 baje Rohan ko 500 dene hain, aur shaam ko gym jana hai"
            className="w-full resize-none rounded-2xl border border-emerald-950/15 bg-[#f4f8f5] p-4 text-base leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => submitTextValue(text)}
            disabled={busy || !text.trim()}
            className="mt-4 w-full rounded-2xl bg-[#064e3b] py-4 text-base font-bold text-white transition hover:bg-[#052e16] disabled:opacity-40"
          >
            {processing ? "Analyzing…" : "Analyze Brain Dump"}
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={busy}
            onClick={() => runSample(s)}
            className="rounded-full border border-emerald-600/35 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-[#064e3b] transition hover:bg-emerald-100 disabled:opacity-40"
          >
            {s.label}
          </button>
        ))}
      </div>

      {processing && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm font-semibold text-[#064e3b]" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600/25 border-t-emerald-600" />
          Analyzing with PimpleAi…
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700">
          {error}
        </div>
      )}

      {stats && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-emerald-950/10 pt-4">
          <span className="rounded-full bg-[#f4f8f5] border border-emerald-950/10 px-3.5 py-1.5 text-xs font-bold text-[#052e16]">
            Brain Dumps: {stats.dumps}
          </span>
          <span className="rounded-full bg-[#f4f8f5] border border-emerald-950/10 px-3.5 py-1.5 text-xs font-bold text-[#052e16]">
            Open Tasks: {stats.pendingTasks}
          </span>
          <span className="rounded-full bg-[#052e16] px-3.5 py-1.5 text-xs font-bold text-emerald-200">
            {formatINR(stats.toCollect)} To Collect
          </span>
        </div>
      )}
    </section>
  );
}

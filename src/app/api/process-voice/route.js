import { analyzeVoice } from "@/lib/pimpleAi";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 500) hits.clear();
  return list.length > MAX_REQUESTS_PER_WINDOW;
}

function jsonError(message, status, code) {
  return Response.json({ ok: false, error: message, code: code || null }, { status });
}

export async function POST(request) {
  const startedAt = Date.now();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return jsonError("Too many requests. Please wait a minute and try again.", 429, "RATE_LIMITED");
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let audioBase64 = null;
    let mimeType = null;
    let text = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("audio");
      mimeType = form.get("mimeType") || (file && file.type) || "audio/webm";
      if (!file || typeof file === "string") {
        return jsonError("No audio file was provided. Record a clip or upload a voice note.", 400, "EMPTY_INPUT");
      }
      if (file.size > MAX_AUDIO_BYTES) {
        return jsonError("Audio file is larger than 4 MB. Please upload a shorter voice note (under about 5 minutes).", 413, "TOO_LARGE");
      }
      if (file.size === 0) {
        return jsonError("The uploaded audio file is empty.", 400, "EMPTY_INPUT");
      }
      const buf = Buffer.from(await file.arrayBuffer());
      audioBase64 = buf.toString("base64");
    } else {
      const body = await request.json().catch(() => ({}));
      text = typeof body?.text === "string" ? body.text.trim() : "";
      if (!text) {
        return jsonError("Please type or speak something first.", 400, "EMPTY_INPUT");
      }
      if (text.length > 10000) {
        return jsonError("Text is too long. Please keep it under about 10,000 characters.", 413, "TOO_LARGE");
      }
    }

    const result = await analyzeVoice({ audioBase64, mimeType, text });
    return Response.json({
      ok: true,
      result,
      processingMs: Date.now() - startedAt,
    });
  } catch (e) {
    if (e?.code === "NO_API_KEY") {
      return jsonError(e.message, 503, "NO_API_KEY");
    }
    if (e?.code === "EMPTY_INPUT") {
      return jsonError(e.message, 400, "EMPTY_INPUT");
    }
    console.error("process-voice failed:", e);
    return jsonError(
      "Analysis failed on the server. Check the model names or API key, or try Text mode.",
      502,
      "AI_FAILED"
    );
  }
}

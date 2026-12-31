import { generateSpeech, generateText, gnani, transcribe } from "gnani-ai";

export const runtime = "nodejs";

// Local demonstration only. Add application authentication and quotas before hosting.
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development" || !process.env.GNANI_API_KEY) {
    return new Response(null, { status: 404 });
  }
  const { origin, hostname } = new URL(request.url);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(hostname) ||
    request.headers.get("origin") !== origin
  ) {
    return new Response(null, { status: 403 });
  }
  if (request.headers.get("content-type") !== "audio/wav")
    return new Response(null, { status: 415 });
  const size = Number(request.headers.get("content-length"));
  if (!Number.isInteger(size) || size <= 44 || size > 960044)
    return new Response(null, { status: 413 });
  const audio = new Uint8Array(await request.arrayBuffer());
  if (
    audio.length !== size ||
    new TextDecoder().decode(audio.subarray(8, 12)) !== "WAVE"
  ) {
    return new Response(null, { status: 400 });
  }
  const options = { maxRetries: 0, abortSignal: request.signal };
  try {
    const result = await transcribe({
      ...options,
      model: gnani.transcription("prisma-v3.0"),
      audio,
    });
    if (!result.text.trim()) return new Response(null, { status: 422 });
    const reply = await generateText({
      ...options,
      model: gnani.chat("evon-v3.5"),
      maxOutputTokens: 128,
      reasoning: "none",
      system: "Answer in one short spoken sentence in English.",
      prompt: result.text,
    });
    if (reply.finishReason !== "stop" || !reply.text.trim())
      return new Response(null, { status: 502 });
    const speech = await generateSpeech({
      ...options,
      model: gnani.speech("timbre-v3.0"),
      text: reply.text,
      voice: "Shivani",
      language: "en",
      outputFormat: "wav",
    });
    return new Response(new Uint8Array(speech.audio.uint8Array), {
      headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

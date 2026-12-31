import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/voice/route";
import { wav } from "./voice-client";

const sdk = vi.hoisted(() => ({
  transcribe: vi.fn(),
  generateText: vi.fn(),
  generateSpeech: vi.fn(),
  gnani: { transcription: vi.fn(), chat: vi.fn(), speech: vi.fn() },
}));
vi.mock("gnani-ai", () => sdk);

it("encodes 16 kHz mono WAV with clipped PCM samples", async () => {
  const clip = wav(new Float32Array([-2, 0, 2]));
  const bytes = new DataView(await clip.arrayBuffer());
  expect(clip.type).toBe("audio/wav");
  expect(bytes.getUint32(24, true)).toBe(16000);
  expect(bytes.getUint32(40, true)).toBe(6);
  expect(bytes.getInt16(44, true)).toBe(-32768);
  expect(bytes.getInt16(46, true)).toBe(0);
  expect(bytes.getInt16(48, true)).toBe(32767);
});

describe("local Gnani voice example", () => {
  const origin = "http://localhost:3000";
  const body = wav(new Float32Array(320));
  function request(headers: Record<string, string> = {}) {
    return new Request(origin + "/api/voice", {
      method: "POST",
      body,
      headers: {
        origin,
        "content-length": String(body.size),
        ...headers,
      },
    });
  }
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("GNANI_API_KEY", "offline-test");
    sdk.transcribe.mockResolvedValue({ text: "Hello" });
    sdk.generateText.mockResolvedValue({ text: "Hi", finishReason: "stop" });
    sdk.generateSpeech.mockResolvedValue({
      audio: { uint8Array: new Uint8Array([7, 8]) },
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });
  it("stays disabled outside development or without a server key", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await POST(request())).status).toBe(404);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("GNANI_API_KEY", undefined);
    expect((await POST(request())).status).toBe(404);
    expect(sdk.transcribe).not.toHaveBeenCalled();
  });
  it("rejects other origins, oversized bodies and unsupported media", async () => {
    expect(
      (await POST(request({ origin: "https://example.org" }))).status,
    ).toBe(403);
    expect((await POST(request({ "content-length": "12000000" }))).status).toBe(
      413,
    );
    expect((await POST(request({ "content-type": "text/plain" }))).status).toBe(
      415,
    );
    expect(sdk.transcribe).not.toHaveBeenCalled();
  });
  it("sends only a complete reply for synthesis and returns uncached speech", async () => {
    const input = request();
    const response = await POST(input);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/wav");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([7, 8]);
    expect(sdk.generateText).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "Hello", abortSignal: input.signal }),
    );
    expect(sdk.generateSpeech).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Hi", abortSignal: input.signal }),
    );
    sdk.generateText.mockResolvedValue({
      text: "Partial",
      finishReason: "length",
    });
    expect((await POST(request())).status).toBe(502);
    expect(sdk.generateSpeech).toHaveBeenCalledTimes(1);
  });
  it("keeps provider errors off the client", async () => {
    sdk.transcribe.mockRejectedValue(new Error("private provider details"));
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
  });
});

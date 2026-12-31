// Normalize MediaRecorder's browser-dependent format to 16 kHz mono PCM WAV.
export function wav(samples: Float32Array) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  function tag(offset: number, value: string) {
    for (let i = 0; i < value.length; i++)
      view.setUint8(offset + i, value.charCodeAt(i));
  }
  tag(0, "RIFF");
  view.setUint32(4, buffer.byteLength - 8, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => {
    const normalized = Math.min(1, Math.max(-1, sample));
    view.setInt16(
      44 + i * 2,
      normalized < 0 ? normalized * 32768 : normalized * 32767,
      true,
    );
  });
  return new Blob([buffer], { type: "audio/wav" });
}

export async function requestReply(clip: Blob, signal: AbortSignal) {
  const context = new OfflineAudioContext(1, 1, 16000);
  const audio = await context.decodeAudioData(await clip.arrayBuffer());
  const response = await fetch("/api/voice", {
    method: "POST",
    body: wav(audio.getChannelData(0)),
    signal,
  });
  if (!response.ok) throw new Error("Could not get a voice reply. Try again.");
  return response.blob();
}

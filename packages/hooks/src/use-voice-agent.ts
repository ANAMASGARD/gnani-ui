"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Read on demand from the visualizer's frame loop. No timers or React updates.
function meter(context: AudioContext, source: AudioNode) {
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  source.connect(analyser);
  return {
    read() {
      analyser.getFloatTimeDomainData(samples);
      let power = 0;
      for (const sample of samples) power += sample * sample;
      const rms = Math.sqrt(power / samples.length);
      return Math.min(1, Math.sqrt(Math.max(0, rms - 0.006) * 5));
    },
    dispose() {
      source.disconnect();
      analyser.disconnect();
    },
  };
}

function useAudio() {
  const stream = useRef<MediaStream | null>(null);
  const context = useRef<AudioContext | null>(null);
  const input = useRef<ReturnType<typeof meter> | null>(null);
  const output = useRef<ReturnType<typeof meter> | null>(null);
  const generation = useRef(0);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const stop = useCallback(() => {
    generation.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    input.current?.dispose();
    output.current?.dispose();
    input.current = output.current = null;
    void context.current?.close().catch(() => {});
    context.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access requires HTTPS or localhost.");
    }
    const request = generation.current;
    // Start the context in the user gesture. Audio capture still works if
    // the browser denies Web Audio or has no more contexts available.
    try {
      context.current = new AudioContext();
      void context.current.resume().catch(() => {});
    } catch {
      context.current = null;
    }
    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (request !== generation.current) {
        throw new DOMException("Microphone request cancelled", "AbortError");
      }
      stop();
      throw error;
    }
    if (request !== generation.current) {
      mic.getTracks().forEach((track) => track.stop());
      throw new DOMException("Microphone request cancelled", "AbortError");
    }
    stream.current = mic;
    mic.getAudioTracks().forEach((track) => {
      track.enabled = !mutedRef.current;
    });
    const ctx = context.current;
    if (ctx) {
      try {
        // Never route microphone input to the speakers.
        input.current = meter(ctx, ctx.createMediaStreamSource(mic));
      } catch {
        input.current = null;
      }
    }
    return mic;
  }, [stop]);
  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    stream.current?.getAudioTracks().forEach((track) => {
      track.enabled = !mutedRef.current;
    });
    setMuted(mutedRef.current);
  }, []);
  const getInputVolume = useCallback(
    () => (mutedRef.current ? 0 : (input.current?.read() ?? 0)),
    [],
  );
  const connectOutput = useCallback((audio: HTMLAudioElement) => {
    const ctx = context.current;
    if (!ctx || ctx.state !== "running") return;
    try {
      const source = ctx.createMediaElementSource(audio);
      // Keep playback independent of the analyser.
      source.connect(ctx.destination);
      output.current = meter(ctx, source);
    } catch {
      output.current = null;
    }
  }, []);
  return {
    start,
    stop,
    muted,
    toggleMute,
    getInputVolume,
    connectOutput,
    output,
  };
}

/** Acquire audio only on demand. A late permission grant cannot revive a stopped mic. */
export function useMicrophone() {
  const { start, stop, muted, toggleMute, getInputVolume } = useAudio();
  return { start, stop, muted, toggleMute, getInputVolume };
}

export type VoiceStatus =
  "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";
export interface VoiceAgentOptions {
  /** Receive one MediaRecorder clip and return a playable audio response. */
  respond: (recording: Blob, signal: AbortSignal) => Promise<Blob>;
  /** End a recording after this many milliseconds. Defaults to 25 seconds. */
  maxRecordingMs?: number;
}

/** A turn-based session. No recording is sent by ending a call. */
export function useVoiceAgent({
  respond,
  maxRecordingMs = 25000,
}: VoiceAgentOptions) {
  const {
    start,
    stop,
    muted,
    toggleMute,
    getInputVolume,
    connectOutput,
    output,
  } = useAudio();
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<Error | null>(null);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const silent = useRef(false);
  const session = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const getOutputVolume = useCallback(
    () => (silent.current ? 0 : (output.current?.read() ?? 0)),
    [output],
  );
  const getRecordingVolume = useCallback(
    () => (recorder.current?.state === "recording" ? getInputVolume() : 0),
    [getInputVolume],
  );

  const cleanup = useCallback(() => {
    session.current?.abort();
    session.current = null;
    stop();
  }, [stop]);
  useEffect(() => cleanup, [cleanup]);

  function onEnd() {
    cleanup();
    setStatus("idle");
    setError(null);
  }

  function onSend() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function onStart() {
    if (session.current) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setError(null);
    setStatus("connecting");

    function fail(reason: unknown) {
      if (signal.aborted) return;
      cleanup();
      setError(
        reason instanceof Error ? reason : new Error("Voice session failed"),
      );
      setStatus("error");
    }

    function listen(mic: MediaStream) {
      if (signal.aborted) return;
      const input = new MediaRecorder(mic);
      recorder.current = input;
      const chunks: Blob[] = [];
      input.ondataavailable = ({ data }) => chunks.push(data);
      input.onerror = () => fail(new Error("Unable to record audio"));
      input.start();
      setStatus("listening");
      const timer = setTimeout(onSend, maxRecordingMs);
      const cancel = () => {
        clearTimeout(timer);
        if (input.state !== "inactive") input.stop();
        recorder.current = null;
      };
      signal.addEventListener("abort", cancel, { once: true });
      input.onstop = async () => {
        signal.removeEventListener("abort", cancel);
        clearTimeout(timer);
        if (signal.aborted) return;
        recorder.current = null;
        setStatus("thinking");
        try {
          const clip = new Blob(chunks, { type: input.mimeType });
          if (!clip.size) throw new Error("No audio recorded");
          const reply = await respond(clip, signal);
          if (signal.aborted) return;
          const audio = new Audio();
          player.current = audio;
          const url = URL.createObjectURL(reply);
          const dispose = () => {
            audio.pause();
            output.current?.dispose();
            output.current = null;
            URL.revokeObjectURL(url);
            player.current = null;
          };
          signal.addEventListener("abort", dispose, { once: true });
          audio.muted = silent.current;
          audio.onerror = () => fail(new Error("Unable to play the response"));
          audio.onended = () => {
            if (signal.aborted) return;
            signal.removeEventListener("abort", dispose);
            dispose();
            try {
              listen(mic);
            } catch (reason) {
              fail(reason);
            }
          };
          audio.src = url;
          connectOutput(audio);
          setStatus("speaking");
          await audio.play();
        } catch (reason) {
          fail(reason);
        }
      };
    }

    try {
      const mic = await start();
      if (signal.aborted) return;
      for (const track of mic.getAudioTracks()) {
        track.addEventListener(
          "ended",
          () => fail(new Error("Microphone disconnected")),
          { signal },
        );
      }
      listen(mic);
    } catch (reason) {
      fail(reason);
    }
  }

  function onToggleSpeaker() {
    silent.current = !silent.current;
    if (player.current) player.current.muted = silent.current;
    setSpeakerMuted(silent.current);
  }

  return {
    status,
    error,
    onStart,
    onEnd,
    onSend,
    getInputVolume: getRecordingVolume,
    getOutputVolume,
    muted,
    onToggleMute: toggleMute,
    speakerMuted,
    onToggleSpeaker,
  };
}

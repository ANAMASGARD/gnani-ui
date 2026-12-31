"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Acquire audio only on demand. A late permission grant cannot revive a stopped mic. */
export function useMicrophone() {
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const stop = useCallback(() => {
    generation.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access requires HTTPS or localhost.");
    }
    const request = generation.current;
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (request !== generation.current) {
      mic.getTracks().forEach((track) => track.stop());
      throw new DOMException("Microphone request cancelled", "AbortError");
    }
    stream.current = mic;
    mic.getAudioTracks().forEach((track) => {
      track.enabled = !mutedRef.current;
    });
    return mic;
  }, [stop]);
  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    stream.current?.getAudioTracks().forEach((track) => {
      track.enabled = !mutedRef.current;
    });
    setMuted(mutedRef.current);
  }, []);
  return { start, stop, muted, toggleMute };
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
  const { start, stop, muted, toggleMute } = useMicrophone();
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<Error | null>(null);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const silent = useRef(false);
  const session = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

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
    muted,
    onToggleMute: toggleMute,
    speakerMuted,
    onToggleSpeaker,
  };
}

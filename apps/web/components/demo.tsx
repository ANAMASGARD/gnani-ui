"use client";
import { useState, useEffect } from "react";
import {
  VoiceAgent,
  type OrbProps,
  CallControls,
  Waveform,
  type VoiceStatus,
} from "gnani-ui";
import { useVoiceAgent } from "gnani-ui-hooks";
import { Button } from "@/components/ui/button";
import { requestReply } from "@/lib/voice-client";

export type ComponentName =
  "voice-agent" | "voice-orb" | "call-controls" | "waveform";
type Appearance = Pick<
  OrbProps,
  "hue" | "size" | "colors" | "paused" | "seed" | "variant"
> & { name?: string };

function useDemo(name: string) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const greeting = `Hi, I’m ${name}. How can I help?`;

  useEffect(() => {
    if (status === "idle" || (status === "listening" && muted)) return;
    const next: Partial<Record<VoiceStatus, VoiceStatus>> = {
      connecting: "speaking",
      speaking: "listening",
      listening: "thinking",
      thinking: "speaking",
    };
    const timer = setTimeout(
      () => setStatus(next[status] ?? "idle"),
      status === "speaking" ? 3200 : status === "listening" ? 5000 : 1000,
    );
    return () => clearTimeout(timer);
  }, [status, muted]);

  useEffect(() => {
    if (status !== "speaking" || speakerMuted || !window.speechSynthesis)
      return;
    const voice = speechSynthesis
      .getVoices()
      .find((v) => v.localService && v.lang.startsWith("en"));
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(greeting);
    utterance.voice = voice;
    speechSynthesis.speak(utterance);
    return () => speechSynthesis.cancel();
  }, [status, speakerMuted, greeting]);

  return {
    status,
    onStart: () => setStatus("connecting"),
    onEnd: () => setStatus("idle"),
    muted,
    onToggleMute: () => setMuted(!muted),
    speakerMuted,
    getOutputVolume: speakerMuted ? () => 0 : undefined,
    onToggleSpeaker: () => setSpeakerMuted(!speakerMuted),
    caption:
      status === "speaking"
        ? greeting
        : status === "listening" && !muted
          ? "Listening (demo)"
          : undefined,
  };
}

export function Demo({
  component = "voice-agent",
  name = "Mira",
  ...appearance
}: Appearance & { component?: Exclude<ComponentName, "voice-orb"> }) {
  const agent = useDemo(name);
  if (component === "call-controls") return <CallControls {...agent} />;
  if (component === "waveform")
    return (
      <Waveform
        levels={Array.from({ length: 36 }, (_, i) =>
          Math.abs(Math.sin(i * 0.5) * Math.sin(i * 0.14)),
        )}
      />
    );
  return <VoiceAgent {...agent} name={name} {...appearance} />;
}

function LiveAgent(props: Appearance) {
  const { error, ...agent } = useVoiceAgent({ respond: requestReply });
  return (
    <VoiceAgent
      {...props}
      {...agent}
      caption={
        error?.message ??
        (agent.status === "listening" && !agent.muted
          ? "Speak, then press send"
          : undefined)
      }
    />
  );
}

export function Playground({ live, ...props }: Appearance & { live: boolean }) {
  const [enabled, setEnabled] = useState(false);
  return (
    <>
      {enabled ? <LiveAgent {...props} /> : <Demo {...props} />}
      <div className="live-toggle">
        {live ? (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEnabled(!enabled)}
            >
              {enabled ? "Switch to demo" : "Use Gnani AI"}
            </Button>
            <p>
              Live calls send recorded speech to Gnani AI on send or after 25
              seconds. Usage fees may apply.
            </p>
          </>
        ) : (
          <p>
            Simulated call. Set GNANI_API_KEY in the web app’s .env.local and
            restart development to enable live calls.
          </p>
        )}
      </div>
    </>
  );
}

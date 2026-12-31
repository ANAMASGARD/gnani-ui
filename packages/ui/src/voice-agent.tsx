"use client";

import { type CSSProperties, type ReactNode } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Volume2,
  VolumeX,
  Send,
} from "lucide-react";

import { VoiceOrb, type OrbProps, type VoiceStatus } from "./orb.js";
export * from "./orb.js";

const statusText: Record<VoiceStatus, string> = {
  idle: "Ready to talk",
  connecting: "Connecting…",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  error: "Call failed",
};

export interface WaveformProps {
  /** Normalized amplitudes, between 0 and 1. */
  levels: readonly number[];
  className?: string;
}

export function Waveform({ levels, className }: WaveformProps) {
  return (
    <span
      className={["gnani-waveform", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      {levels.map((v, i) => (
        <span
          key={i}
          style={{ height: `${Math.min(100, Math.max(5, (v || 0) * 100))}%` }}
        />
      ))}
    </span>
  );
}

export interface CallControlsProps {
  status: VoiceStatus;
  onStart: () => void;
  onEnd: () => void;
  /** For push-to-send sessions. Omit when the transport detects the end of speech. */
  onSend?: () => void;
  muted?: boolean;
  onToggleMute?: () => void;
  speakerMuted?: boolean;
  onToggleSpeaker?: () => void;
}

export function CallControls({
  status,
  onStart,
  onEnd,
  onSend,
  muted,
  onToggleMute,
  speakerMuted,
  onToggleSpeaker,
}: CallControlsProps) {
  const active = status !== "idle" && status !== "error";
  const Microphone = muted ? MicOff : Mic;
  const Speaker = speakerMuted ? VolumeX : Volume2;
  const Action = active ? PhoneOff : Phone;
  return (
    <div className="gnani-controls" role="group" aria-label="Call controls">
      {onToggleMute && (
        <button
          type="button"
          onClick={onToggleMute}
          aria-label="Mute microphone"
          aria-pressed={!!muted}
          title={muted ? "Unmute microphone" : "Mute microphone"}
        >
          <Microphone aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        className="gnani-action"
        data-active={active}
        onClick={active ? onEnd : onStart}
      >
        <Action aria-hidden="true" />
        {active ? "End call" : status === "error" ? "Retry" : "Start call"}
      </button>
      {onToggleSpeaker && (
        <button
          type="button"
          onClick={onToggleSpeaker}
          aria-label="Mute speaker"
          aria-pressed={!!speakerMuted}
          title={speakerMuted ? "Unmute speaker" : "Mute speaker"}
        >
          <Speaker aria-hidden="true" />
        </button>
      )}
      {onSend && status === "listening" && (
        <button
          type="button"
          onClick={onSend}
          aria-label="Send recording"
          title="Send recording"
        >
          <Send aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export interface VoiceAgentProps
  extends CallControlsProps, Omit<OrbProps, "status" | "agentState"> {
  name?: string;
  caption?: ReactNode;
  style?: CSSProperties;
}

export function VoiceAgent({
  name = "Mira",
  caption,
  className,
  style,
  ...controls
}: VoiceAgentProps) {
  return (
    <section
      className={["gnani-agent", className].filter(Boolean).join(" ")}
      style={style}
      aria-label={name}
    >
      <VoiceOrb {...controls} />
      <div className="gnani-info">
        <strong>{name}</strong>
        <div
          className="gnani-status"
          role="status"
          data-status={controls.status}
        >
          {caption ??
            (controls.muted && controls.status === "listening"
              ? "Microphone muted"
              : statusText[controls.status])}
        </div>
      </div>
      <CallControls {...controls} />
    </section>
  );
}

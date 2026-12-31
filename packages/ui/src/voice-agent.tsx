"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Volume2,
  VolumeX,
  Send,
} from "lucide-react";

export type VoiceStatus =
  "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";

const statusText: Record<VoiceStatus, string> = {
  idle: "Ready to talk",
  connecting: "Connecting…",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  error: "Call failed",
};

export interface VoiceOrbProps {
  status?: VoiceStatus;
  /** Rotate the default orange palette by this many degrees. */
  hue?: number;
  size?: number;
  className?: string;
}

/** A set of curved strands forming a translucent ribbon inside the orb. */
function Ribbon({ id }: { id: string }) {
  return (
    <g id={id} fill="none">
      {Array.from({ length: 60 }, (_, i) => {
        const t = i / 59;
        return (
          <path
            key={i}
            d={`M -42 ${(70 + t * 50).toFixed(2)} C 63 ${(-115 + t * 330).toFixed(2)} 123 ${(290 - t * 140).toFixed(2)} 237 ${(35 + t * 46).toFixed(2)}`}
            strokeWidth={i % 4 === 0 ? 0.9 : 0.45}
            opacity={(0.16 + (1 - t) * 0.59).toFixed(3)}
          />
        );
      })}
    </g>
  );
}

export function VoiceOrb({
  status = "idle",
  hue = 0,
  size = 172,
  className,
}: VoiceOrbProps) {
  const id = useId().replace(/:/g, "");
  const ribbon = `${id}-ribbon`;
  const paint = (name: string) => `url(#${id}-${name})`;
  return (
    <svg
      className={["gnani-orb", className].filter(Boolean).join(" ")}
      aria-hidden="true"
      width={size}
      height={size}
      style={{ filter: `hue-rotate(${hue}deg)` }}
      data-status={status}
      viewBox="0 0 200 200"
    >
      <defs>
        <Ribbon id={ribbon} />
        <clipPath id={`${id}-clip`}>
          <circle cx="100" cy="100" r="98" />
        </clipPath>
        <radialGradient id={`${id}-body`} cx="32%" cy="22%" r="83%">
          <stop stopColor="#fff6dc" />
          <stop offset=".25" stopColor="#ffb974" />
          <stop offset=".52" stopColor="#ff631a" />
          <stop offset=".79" stopColor="#fc3212" />
          <stop offset=".95" stopColor="#ff5026" />
          <stop offset="1" stopColor="#ffc287" />
        </radialGradient>
        <radialGradient id={`${id}-rim`} r="50%">
          <stop offset=".78" stopColor="#fff" stopOpacity="0" />
          <stop offset=".94" stopColor="#ffce98" stopOpacity=".25" />
          <stop offset="1" stopColor="#fff9e9" stopOpacity=".78" />
        </radialGradient>
        <linearGradient id={`${id}-silk`} x2="0.75" y2="0.45">
          <stop stopColor="#fff" stopOpacity=".2" />
          <stop offset=".32" stopColor="#fffce8" />
          <stop offset=".65" stopColor="#ffae66" />
          <stop offset="1" stopColor="#fff1c2" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} x2="1" y2=".68">
          <stop stopColor="#ff5820" />
          <stop offset=".44" stopColor="#ec2305" />
          <stop offset=".9" stopColor="#ff7315" />
          <stop offset="1" stopColor="#ffca71" />
        </linearGradient>
      </defs>
      <g clipPath={paint("clip")}>
        <circle cx="100" cy="100" r="98" fill={paint("body")} />
        <g className="gnani-orb-inner">
          <path
            d="M -30 76 C 60 200 128 -40 236 110 L 240 240 L -30 240 Z"
            fill={paint("flame")}
          />
          <use
            href={`#${ribbon}`}
            transform="rotate(140 100 100)"
            stroke={paint("silk")}
          />
          <use
            href={`#${ribbon}`}
            transform="rotate(-25 100 100)"
            stroke={paint("flame")}
          />
          <use
            href={`#${ribbon}`}
            transform="rotate(8 100 100)"
            stroke={paint("silk")}
          />
        </g>
        <g className="gnani-orb-outer">
          <use
            href={`#${ribbon}`}
            transform="rotate(-25 100 100)"
            stroke={paint("silk")}
          />
          <use
            href={`#${ribbon}`}
            transform="rotate(70 100 100)"
            stroke={paint("silk")}
          />
        </g>
        <circle cx="100" cy="100" r="98" fill={paint("rim")} />
      </g>
    </svg>
  );
}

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

export interface VoiceAgentProps extends CallControlsProps {
  name?: string;
  caption?: ReactNode;
  hue?: number;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function VoiceAgent({
  name = "Mira",
  caption,
  hue,
  size,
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
      <VoiceOrb status={controls.status} hue={hue} size={size} />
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

"use client";

import { useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import {
  VoiceOrb,
  orbPalettes,
  type OrbProps,
  type OrbVariant,
  type VoiceStatus,
} from "gnani-ui";
import { useMicrophone } from "gnani-ui-hooks";
import { Button } from "@/components/ui/button";

export type Appearance = {
  variant: OrbVariant;
  colors: NonNullable<OrbProps["colors"]>;
};

// The miniature strip follows this order so the selector needs no GL contexts.
const presets = [
  { name: "Vesper", variant: "vesper", colors: orbPalettes.vesper },
  { name: "Uranus", variant: "uranus", colors: orbPalettes.uranus },
  { name: "Jupiter", variant: "jupiter", colors: orbPalettes.jupiter },
  { name: "Ocean", variant: "liquid", colors: orbPalettes.liquid },
  { name: "Iris", variant: "liquid", colors: ["#5030d2", "#ff86ce"] },
  { name: "Ember", variant: "liquid", colors: ["#b42412", "#ffb445"] },
  { name: "Forest", variant: "liquid", colors: ["#103f41", "#70d8a4"] },
  { name: "Dusk", variant: "liquid", colors: ["#301b46", "#fd6353"] },
] as const satisfies (Appearance & { name: string })[];

export function Swatches({
  colors,
  variant,
  onChange,
}: Appearance & {
  onChange: (preset: Appearance) => void;
}) {
  return (
    <div className="orb-swatches" role="group" aria-label="Orb palette">
      {presets.map(({ name, colors: pair, variant: surface }, index) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={
            surface === variant &&
            pair[0] === colors[0] &&
            pair[1] === colors[1]
          }
          onClick={() => onChange({ variant: surface, colors: pair })}
        >
          <span
            aria-hidden
            style={{
              backgroundPositionX: `${(100 * index) / (presets.length - 1)}%`,
            }}
          />
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

export function OrbDemo({
  status,
  onStatus,
  colors,
  variant,
  onPreset,
  ...props
}: OrbProps &
  Appearance & {
    status: VoiceStatus;
    onStatus: (status: VoiceStatus) => void;
    onPreset: (preset: Appearance) => void;
  }) {
  const mic = useMicrophone();
  const request = useRef(0);
  const [capture, setCapture] = useState<"off" | "pending" | "live">("off");
  const [error, setError] = useState("");
  const enabled = capture !== "off";

  function stop() {
    request.current++;
    mic.stop();
    setCapture("off");
  }

  async function start() {
    const id = ++request.current;
    setError("");
    onStatus("listening");
    setCapture("pending");
    try {
      const stream = await mic.start();
      stream
        .getAudioTracks()[0]
        ?.addEventListener("ended", stop, { once: true });
      setCapture("live");
    } catch {
      if (id !== request.current) return;
      setCapture("off");
      setError(
        "Microphone unavailable. Check your browser permissions and try again.",
      );
    }
  }

  return (
    <>
      <VoiceOrb
        {...props}
        variant={variant}
        colors={colors}
        status={status}
        getInputVolume={enabled ? mic.getInputVolume : undefined}
      />
      <Swatches colors={colors} variant={variant} onChange={onPreset} />
      <div className="orb-actions">
        <div className="orb-states" role="group" aria-label="Agent state">
          {(["idle", "listening", "thinking", "speaking"] as const).map(
            (state) => (
              <button
                type="button"
                key={state}
                aria-pressed={status === state}
                onClick={() => {
                  if (enabled) stop();
                  setError("");
                  onStatus(state);
                }}
              >
                {state[0].toUpperCase() + state.slice(1)}
              </button>
            ),
          )}
        </div>
        <Button
          variant={enabled ? "default" : "outline"}
          data-capture={enabled}
          size="lg"
          onClick={enabled ? stop : start}
          title="Audio stays on this device"
        >
          {enabled ? (
            <Square data-icon="inline-start" />
          ) : (
            <Mic data-icon="inline-start" />
          )}
          {capture === "pending"
            ? "Cancel"
            : enabled
              ? "Stop microphone"
              : "Use microphone"}
        </Button>
      </div>
      {(enabled || error) && (
        <div role="status" className="orb-notice">
          {error ||
            (capture === "pending"
              ? "Waiting for microphone permission…"
              : "Your voice drives the motion. Audio stays on this device.")}
        </div>
      )}
    </>
  );
}

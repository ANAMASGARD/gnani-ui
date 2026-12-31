"use client";

import { useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { VoiceOrb, type OrbProps, type VoiceStatus } from "gnani-ui";
import { useMicrophone } from "gnani-ui-hooks";
import { Button } from "@/components/ui/button";

export const palettes = {
  Ocean: ["#3832c9", "#19e2cc"],
  Iris: ["#5030d2", "#ff86ce"],
  Ember: ["#b42412", "#ffb445"],
  Forest: ["#103f41", "#70d8a4"],
  Dusk: ["#301b46", "#fd6353"],
} as const;
export type Palette = NonNullable<OrbProps["colors"]>;

export function Swatches({
  colors,
  onChange,
}: {
  colors: Palette;
  onChange: (pair: Palette) => void;
}) {
  return (
    <div className="orb-swatches" role="group" aria-label="Orb palette">
      {Object.entries(palettes).map(([name, pair]) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={pair[0] === colors[0] && pair[1] === colors[1]}
          onClick={() => onChange(pair)}
        >
          <span
            style={{
              background: `linear-gradient(145deg, ${pair[1]} 20%, ${pair[0]} 86%)`,
            }}
          />
        </button>
      ))}
    </div>
  );
}

export function OrbDemo({
  status,
  onStatus,
  colors,
  onColors,
  ...props
}: OrbProps & {
  status: VoiceStatus;
  onStatus: (status: VoiceStatus) => void;
  colors: Palette;
  onColors: (pair: Palette) => void;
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
        colors={colors}
        status={status}
        getInputVolume={enabled ? mic.getInputVolume : undefined}
      />
      <Swatches colors={colors} onChange={onColors} />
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
              : "Speak to move the waves. Audio stays on this device.")}
        </div>
      )}
    </>
  );
}

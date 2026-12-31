"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createGL, createSoftware, type Frame } from "./orb-renderer.js";
import { advanceWeather, createWeather } from "./orb-weather.js";

export type VoiceStatus =
  "idle" | "connecting" | "listening" | "thinking" | "speaking" | "error";
export type AgentState = "thinking" | "listening" | "talking" | null;
type Colors = readonly [string, string];
export type OrbVariant = Frame["variant"];
export const orbPalettes = {
  liquid: ["#3832c9", "#19e2cc"],
  uranus: ["#10455b", "#8fd9da"],
  jupiter: ["#8e4526", "#edc598"],
  vesper: ["#02295f", "#12c6b9"],
} as const satisfies Record<OrbVariant, Colors>;

export interface OrbProps {
  status?: VoiceStatus;
  agentState?: AgentState;
  /** The original liquid surface or a cloud-covered planet. */
  variant?: OrbVariant;
  /** Shadow and highlight colors, in #rgb or #rrggbb. */
  colors?: Colors;
  colorsRef?: RefObject<Colors | null>;
  hue?: number;
  size?: number;
  seed?: number;
  resizeDebounce?: number;
  paused?: boolean;
  volumeMode?: "auto" | "manual";
  manualInput?: number;
  manualOutput?: number;
  inputVolumeRef?: RefObject<number | null>;
  outputVolumeRef?: RefObject<number | null>;
  getInputVolume?: () => number;
  getOutputVolume?: () => number;
  className?: string;
}

export type VoiceOrbProps = OrbProps;

function colorOr(color: string | undefined, fallback: string) {
  return color && /^#([\da-f]{3}|[\da-f]{6})$/i.test(color) ? color : fallback;
}

function rgb(hex: string) {
  const value = parseInt(
    hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1),
    16,
  );
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function statusFor({ status, agentState }: OrbProps): VoiceStatus {
  return (
    status ?? (agentState === "talking" ? "speaking" : (agentState ?? "idle"))
  );
}

function level(value?: number | null) {
  return value && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function volume(props: OrbProps, status: VoiceStatus, elapsed: number) {
  if (props.volumeMode === "manual") {
    return Math.max(level(props.manualInput), level(props.manualOutput));
  }
  const input = props.getInputVolume?.() ?? props.inputVolumeRef?.current;
  const output = props.getOutputVolume?.() ?? props.outputVolumeRef?.current;
  // State-only demos have no audio stream. An explicit zero always stays quiet.
  if (status === "speaking" && output == null && input == null) {
    return (
      0.4 + 0.23 * Math.sin(elapsed * 11) + 0.17 * Math.sin(elapsed * 17.3)
    );
  }
  return Math.max(level(input), level(output));
}

function mountOrb(host: HTMLElement, read: () => OrbProps) {
  const surface = document.createElement("canvas");
  let renderer: ReturnType<typeof createGL> | ReturnType<typeof createSoftware>;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const frame: Frame = {
    ...createWeather(),
    variant: read().variant ?? "liquid",
    time: 0,
    swell: 0,
    eddy: 0,
    seed: 0,
    deep: new Float32Array(3),
    tide: new Float32Array(3),
  };
  const seed = Math.random() * Math.PI * 2;
  let colors: Colors | undefined;
  let deep: number[], tide: number[];
  let visible = true;
  let elapsed = 0;
  let previous = 0;
  let raf = 0;
  let resizeTimer: number | undefined;

  function draw(now: number) {
    raf = 0;
    if (!renderer || !visible || document.hidden) return;
    const props = read();
    const still = props.paused || reduced.matches;
    const status = statusFor(props);
    const dt = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
    const interval = renderer.type === "canvas2d" ? 1 / 25 : 1 / 65;
    if (!still && dt > 0 && dt < interval) {
      raf = requestAnimationFrame(draw);
      return;
    }
    previous = now;
    const variant = props.variant ?? "liquid";
    const palette = orbPalettes[variant];
    const pair = props.colorsRef?.current ?? props.colors ?? palette;
    const instant = !colors || still || variant !== frame.variant;
    if (
      !colors ||
      variant !== frame.variant ||
      pair[0] !== colors[0] ||
      pair[1] !== colors[1]
    ) {
      frame.variant = variant;
      colors = [pair[0], pair[1]];
      deep = rgb(colorOr(pair[0], palette[0]));
      tide = rgb(colorOr(pair[1], palette[1]));
    }
    const blend = instant ? 1 : 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 3; i++) {
      frame.deep[i] += (deep[i] - frame.deep[i]) * blend;
      frame.tide[i] += (tide[i] - frame.tide[i]) * blend;
    }
    // Space successive integer seeds by the golden angle.
    frame.seed =
      props.seed !== undefined && Number.isFinite(props.seed)
        ? (props.seed * 2.399963) % (Math.PI * 2)
        : seed;
    if (!still) {
      elapsed += dt;
      const energy = volume(props, status, elapsed);
      const thinking = status === "thinking" || status === "connecting";
      // Follow syllables quickly and let the surface settle between phrases.
      const decay = energy > frame.swell ? 0.068 : 0.32;
      frame.swell += (energy - frame.swell) * (1 - Math.exp(-dt / decay));
      advanceWeather(frame, energy, dt);
      frame.eddy += (Number(thinking) - frame.eddy) * (1 - Math.exp(-dt * 3));
      const drift =
        status === "listening" ? 0.105 : status === "speaking" ? 0.2 : 0.065;
      frame.time += dt * (drift + frame.eddy * 0.38 + frame.swell * 1.18);
      raf = requestAnimationFrame(draw);
    }
    renderer.draw(frame);
  }

  function update() {
    const motion = reduced.matches
      ? "reduced"
      : read().paused
        ? "paused"
        : "active";
    if (host.dataset.motion !== motion) {
      host.dataset.motion = motion;
      previous = 0;
    }
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function resize() {
    if (renderer && renderer.type !== "canvas2d") {
      const size = Math.max(
        1,
        Math.min(
          1024,
          Math.round(host.clientWidth * Math.min(2, window.devicePixelRatio)),
        ),
      );
      if (surface.width !== size || surface.height !== size) {
        surface.width = surface.height = size;
        previous = 0;
      }
    }
    update();
  }

  function display(canvas: HTMLCanvasElement) {
    host.dataset.renderer = renderer?.type ?? "css";
    canvas.style.cssText =
      "position:absolute;inset:0;display:block;width:100%;height:100%";
    host.replaceChildren(canvas);
    resize();
  }

  function fallback() {
    // A canvas that has acquired a GL context can't switch to Canvas 2D.
    const canvas = document.createElement("canvas");
    renderer = createSoftware(canvas);
    display(canvas);
  }

  function setup() {
    renderer = createGL(surface);
    if (renderer) display(surface);
    else fallback();
  }

  function onLoss(event: Event) {
    event.preventDefault();
    fallback();
  }

  surface.addEventListener("webglcontextlost", onLoss);
  surface.addEventListener("webglcontextrestored", setup);
  setup();
  const observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, read().resizeDebounce ?? 100);
  });
  observer.observe(host);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
    update();
  });
  visibility.observe(host);
  reduced.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);

  return {
    update,
    dispose() {
      clearTimeout(resizeTimer);
      observer.disconnect();
      visibility.disconnect();
      reduced.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      surface.removeEventListener("webglcontextlost", onLoss);
      surface.removeEventListener("webglcontextrestored", setup);
      cancelAnimationFrame(raf);
      renderer?.dispose();
      host.replaceChildren();
    },
  };
}

export function VoiceOrb(props: VoiceOrbProps) {
  const variant = props.variant ?? "liquid";
  const palette = orbPalettes[variant];
  const host = useRef<HTMLSpanElement>(null);
  const current = useRef(props);
  const orb = useRef<ReturnType<typeof mountOrb> | null>(null);
  useEffect(() => {
    current.current = props;
    orb.current?.update();
  });
  useEffect(() => {
    const instance = mountOrb(host.current!, () => current.current);
    orb.current = instance;
    return () => {
      orb.current = null;
      instance.dispose();
    };
  }, []);
  return (
    <span
      ref={host}
      className={["gnani-orb", props.className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-status={statusFor(props)}
      data-variant={variant}
      style={{
        display: "block",
        position: "relative",
        width: props.size ?? 172,
        maxWidth: "100%",
        aspectRatio: "1",
        borderRadius: "50%",
        overflow: "hidden",
        filter: props.hue ? `hue-rotate(${props.hue}deg)` : undefined,
        background: `radial-gradient(at 32% 18%, #fff, ${colorOr(props.colors?.[1], palette[1])} 32%, ${colorOr(props.colors?.[0], palette[0])} 75%)`,
      }}
    />
  );
}

export { VoiceOrb as Orb };

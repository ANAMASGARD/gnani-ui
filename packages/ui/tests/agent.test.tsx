import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  VoiceAgent,
  CallControls,
  Waveform,
  Orb,
  VoiceOrb,
} from "../src/index.js";

const controls = { onStart: () => {}, onEnd: () => {} };

it("supports both naming conventions without reading client audio during SSR", () => {
  expect(Orb).toBe(VoiceOrb);
  const markup = renderToStaticMarkup(
    <Orb
      agentState="talking"
      colors={["#653abc", "#f55"]}
      seed={12345}
      getInputVolume={() => {
        throw new Error("read before mounting");
      }}
    />,
  );
  expect(markup).toContain('data-status="speaking"');
  expect(markup).toContain('data-variant="liquid"');
  expect(markup).toContain("#653abc");
  expect(markup).toContain('aria-hidden="true"');
  expect(
    renderToStaticMarkup(<Orb status="idle" agentState="talking" />),
  ).toContain('data-status="idle"');
});

it("passes the selected planet and its fallback colors through VoiceAgent", () => {
  const markup = renderToStaticMarkup(
    <VoiceAgent {...controls} status="listening" variant="jupiter" />,
  );
  expect(markup).toContain('data-variant="jupiter"');
  expect(markup).toContain("#8e4526");
  const custom = renderToStaticMarkup(
    <Orb variant="vesper" colors={["#345", "#abc"]} />,
  );
  expect(custom).toContain("#345");
  expect(custom).toContain("#abc");
});

it("renders on the server without starting a microphone or requiring a framework", () => {
  const markup = renderToStaticMarkup(
    <VoiceAgent {...controls} name="Kai" status="idle" />,
  );
  expect(markup).toContain("Kai");
  expect(markup).toContain("Ready to talk");
  expect(markup).toContain("Start call");
  expect(markup).not.toContain("Mute microphone");
});

it("displays only the actions the host supplies", () => {
  const active = renderToStaticMarkup(
    <CallControls
      {...controls}
      status="listening"
      muted
      onToggleMute={() => {}}
      onSend={() => {}}
    />,
  );
  expect(active).toContain('aria-pressed="true"');
  expect(active).toContain("Send recording");
  expect(active).toContain("End call");
  expect(active).not.toContain("Mute speaker");
  const retry = renderToStaticMarkup(
    <CallControls {...controls} status="error" onSend={() => {}} />,
  );
  expect(retry).not.toContain("Send recording");
  expect(retry).toContain("Retry");
});

it("limits out-of-range amplitudes", () => {
  const wave = renderToStaticMarkup(<Waveform levels={[-1, 0.4, 2]} />);
  expect(wave).toContain("height:5%");
  expect(wave).toContain("height:40%");
  expect(wave).toContain("height:100%");
});

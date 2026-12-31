import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { VoiceAgent, CallControls, Waveform } from "../src/index.js";

const controls = { onStart: () => {}, onEnd: () => {} };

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

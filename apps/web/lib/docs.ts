export const pages = {
  introduction: {
    title: "Introduction",
    description:
      "Gnani UI is an open-source collection of React components and hooks for conversational AI.",
  },
  installation: {
    title: "Installation",
    description:
      "Add the components and voice hooks to an existing React project.",
  },
  theming: {
    title: "Theming",
    description:
      "Use CSS variables to match your product and adjust the orb palette with the hue prop.",
  },
  "voice-agent": {
    title: "Voice Agent",
    description:
      "An interactive voice assistant with an animated orb, real-time status, and call controls.",
  },
  "voice-orb": {
    title: "Voice Orb",
    description:
      "An animated orb that responds to the current state of a voice session.",
  },
  waveform: {
    title: "Waveform",
    description:
      "Display a sequence of audio levels as a responsive row of bars.",
  },
  "call-controls": {
    title: "Call Controls",
    description:
      "Start and end a call, mute the microphone, and control speaker output.",
  },
  "use-voice-agent": {
    title: "useVoiceAgent",
    description:
      "Record a turn, send it to your backend, play the reply, and listen again.",
  },
  "use-microphone": {
    title: "useMicrophone",
    description:
      "Request microphone access on demand, mute audio tracks, and release the device.",
  },
  playground: {
    title: "Playground",
    description:
      "Try a simulated call or connect the voice agent to a local Gnani AI backend.",
  },
  changelog: {
    title: "Changelog",
    description: "Changes to Gnani UI and its React hooks.",
  },
} as const;
export type Slug = keyof typeof pages;
export const pathFor = (slug: Slug) =>
  slug === "voice-agent" ? "/" : "/" + slug;

export const snippets = {
  "voice-agent": `"use client";

import { VoiceAgent } from "gnani-ui";
import { useVoiceAgent } from "gnani-ui-hooks";
import "gnani-ui/styles.css";

export function Assistant() {
  const agent = useVoiceAgent({
    // Local playback. Replace with your backend to get AI replies.
    respond: async recording => recording,
  });
  return <VoiceAgent name="Mira" {...agent} />;
}`,
  "voice-orb": `import { VoiceOrb } from "gnani-ui";
import "gnani-ui/styles.css";

<VoiceOrb status="listening" size={172} hue={0} />`,
  waveform: `import { Waveform } from "gnani-ui";
import "gnani-ui/styles.css";

<Waveform levels={[0.1, 0.4, 0.8, 0.6, 1, 0.3, 0.7, 0.2]} />`,
  "call-controls": `"use client";

import { useState } from "react";
import { CallControls } from "gnani-ui";
import "gnani-ui/styles.css";

export function Controls() {
  const [connected, setConnected] = useState(false);
  return (
    <CallControls
      status={connected ? "listening" : "idle"}
      onStart={() => setConnected(true)}
      onEnd={() => setConnected(false)}
    />
  );
}`,
  "use-microphone": `"use client";
import { useMicrophone } from "gnani-ui-hooks";

export function Microphone() {
  const mic = useMicrophone();
  return (
    <>
      <button onClick={mic.start}>Start</button>
      <button onClick={mic.toggleMute}>
        {mic.muted ? "Unmute" : "Mute"}
      </button>
      <button onClick={mic.stop}>Stop</button>
    </>
  );
}`,
  "use-voice-agent": `"use client";
import { useVoiceAgent } from "gnani-ui-hooks";

export function Echo() {
  const call = useVoiceAgent({
    respond: async clip => clip,
  });
  return (
    <>
      <p role="status">{call.error?.message ?? call.status}</p>
      <button onClick={call.onStart}>Start</button>
      <button onClick={call.onSend}>Send</button>
      <button onClick={call.onEnd}>End</button>
    </>
  );
}`,
  theming: `.gnani-agent {
  --gnani-primary: #2448bc;
  --gnani-on-primary: white;
  --gnani-surface: white;
  --gnani-border: #d4d8e8;
  --gnani-button-text: #102054;
}`,
};
export const props = {
  "voice-agent": [
    ["name", "string", "Name shown beneath the orb. Defaults to Mira."],
    ["caption", "ReactNode", "Replace the live status text."],
    [
      "status",
      "VoiceStatus",
      "idle, connecting, listening, thinking, speaking, or error.",
    ],
    [
      "size, hue",
      "number",
      "Orb diameter in pixels and color rotation in degrees.",
    ],
    ["onStart, onEnd", "() => void", "Connect and disconnect the call."],
    ["onSend", "() => void", "Show a send button while listening."],
    ["muted, speakerMuted", "boolean", "Microphone and speaker mute states."],
    [
      "onToggleMute, onToggleSpeaker",
      "() => void",
      "Show and wire the respective mute controls.",
    ],
  ],
  "voice-orb": [
    ["size", "number", "Diameter in pixels."],
    ["hue", "number", "Color rotation in degrees."],
    ["status", "VoiceStatus", "Controls the motion of the orb."],
  ],
  waveform: [["levels", "readonly number[]", "Amplitudes from 0 to 1."]],
};

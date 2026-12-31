# gnani-ui

Controlled voice components for React 18.2 and 19. Install `gnani-ui` alongside
React and React DOM. Import the stylesheet once. No Next.js, Tailwind, or Gnani
credentials are required.

[Documentation and examples](https://github.com/ANAMASGARD/gnani-ui#readme) · [Report an issue](https://github.com/ANAMASGARD/gnani-ui/issues)

```sh
npm install gnani-ui
```

```tsx
"use client";

import { useState } from "react";
import { VoiceAgent } from "gnani-ui";
import "gnani-ui/styles.css";

export function Preview() {
  const [active, setActive] = useState(false);
  return (
    <VoiceAgent
      name="Mira"
      variant="vesper"
      status={active ? "listening" : "idle"}
      onStart={() => setActive(true)}
      onEnd={() => setActive(false)}
    />
  );
}
```

This preview only changes the UI. Try `variant="uranus"` or `variant="jupiter"`
to change planets. For microphone capture, pass the return value
of `useVoiceAgent` from `gnani-ui-hooks` to `VoiceAgent`. You can also connect
your own call transport.

- `CallControls` accepts the same status, callbacks and mute flags as `VoiceAgent`.
  Omit `onSend`, `onToggleMute`, or `onToggleSpeaker` to hide a control.
- `VoiceOrb` uses `status`, `hue` in degrees, and `size` in pixels.
- `Waveform` renders normalized amplitudes from the `levels` array.
- Override `--gnani-primary`, `--gnani-on-primary`, `--gnani-surface`,
  `--gnani-border` and `--gnani-button-text` on the wrapper to theme controls.

## Voice Orb

`Orb` and `VoiceOrb` are the same component. The sphere runs without external
textures or WebGPU. Native WebGL draws the surface and Canvas 2D provides a
simpler animation when WebGL is unavailable. Place a text status near the orb
for people using screen readers or reduced motion.

```tsx
import { Orb } from "gnani-ui";

<Orb
  agentState="talking"
  variant="jupiter"
  seed={11}
  size={240}
  volumeMode="manual"
  manualOutput={0.7}
/>;
```

- Choose `variant="liquid"` (the default), `"vesper"`, `"uranus"` or
  `"jupiter"`. Vesper has oceans and a spiral storm. Uranus has tilted ice-blue
  clouds. Jupiter has opposing cloud belts and an oval storm. All three are
  artistic interpretations generated in the browser.
- When listening, the atmosphere drifts. Rising audio sends waves across
  the clouds. After speech, the winds ease and the last waves fade.
- Set `status` to `idle`, `connecting`, `listening`, `thinking`, `speaking`, or
  `error`. Alternatively, `agentState` accepts `null`, `listening`, `thinking`,
  or `talking`. An explicit `status` takes priority.
- In the default `auto` mode, pass `getInputVolume` and `getOutputVolume`
  callbacks or `inputVolumeRef` and `outputVolumeRef`. Each callback takes
  precedence over its ref. With no volume source, speaking simulates a voice.
- In `manual` mode pass `manualInput` and `manualOutput`. Both modes use the
  louder of the two levels and clamp to 0–1. The orb never opens a microphone.
- Set `colors` to two hex colors (`#rgb` or `#rrggbb`) to tint the surface.
  Each variant has a default pair in `orbPalettes`. Update `colorsRef.current`
  to change the pair during animation. Provide a numeric `seed` for a repeatable start.
- Set `paused` to freeze, `resizeDebounce` to change the resize delay (100 ms),
  or `className` to style the wrapper. Motion stops offscreen and with reduced
  motion. `VoiceAgent` also accepts the orb appearance and volume props.

Ships as ESM with TypeScript declarations. ISC licensed.

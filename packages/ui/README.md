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
      status={active ? "listening" : "idle"}
      onStart={() => setActive(true)}
      onEnd={() => setActive(false)}
    />
  );
}
```

This preview only changes the UI. For microphone capture, pass the return value
of `useVoiceAgent` from `gnani-ui-hooks` to `VoiceAgent`. You can also connect
your own call transport.

- `CallControls` accepts the same status, callbacks and mute flags as `VoiceAgent`.
  Omit `onSend`, `onToggleMute`, or `onToggleSpeaker` to hide a control.
- `VoiceOrb` uses `status`, `hue` in degrees, and `size` in pixels.
- `Waveform` renders normalized amplitudes from the `levels` array.
- Override `--gnani-primary`, `--gnani-on-primary`, `--gnani-surface`,
  `--gnani-border` and `--gnani-button-text` on the wrapper to theme controls.

Ships as ESM with TypeScript declarations. ISC licensed.

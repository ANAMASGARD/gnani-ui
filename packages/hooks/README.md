# gnani-ui-hooks

Headless microphone and turn-based conversation hooks for React 18.2 and 19.
Install `gnani-ui-hooks` alongside React. No UI library or SDK is required.

[Documentation and examples](https://github.com/ANAMASGARD/gnani-ui#readme) · [Report an issue](https://github.com/ANAMASGARD/gnani-ui/issues)

```sh
npm install gnani-ui-hooks
```

```tsx
"use client";

import { useVoiceAgent } from "gnani-ui-hooks";

export function Echo() {
  const session = useVoiceAgent({
    respond: async recording => recording,
  });

  return (
    <>
      <p role="status">{session.error?.message ?? session.status}</p>
      <button onClick={session.onStart}>Start</button>
      <button onClick={session.onSend} disabled={session.status !== "listening"}>
        Send recording
      </button>
      <button onClick={session.onEnd}>End</button>
    </>
  );
}
```

The echo callback plays audio locally. For an agent, supply
`respond(clip: Blob, signal: AbortSignal): Promise<Blob>`. Forward the signal
to your backend request and return a playable audio Blob. The browser selects
the MediaRecorder format. Use HTTPS or localhost and start on a user gesture.
Describe where audio goes before enabling recording.

The hook sends each turn on `onSend()` or once `maxRecordingMs` elapses
(default 25,000). It resumes listening after playback. Ending or unmounting
aborts the request, discards any unfinished recording, stops tracks and releases
the playback URL. `onToggleMute` controls microphone tracks and
`onToggleSpeaker` controls playback. Pass the session to the optional
`gnani-ui` component or wire the callbacks to your own controls.

For direct stream access use `useMicrophone()`. Call `await start()` to get a
MediaStream, `toggleMute()` to disable or enable tracks, and `stop()` when done.

Both hooks expose `getInputVolume()`. The voice agent also exposes
`getOutputVolume()` during playback. These functions read normalized levels
from Web Audio on demand and return zero for muted or inactive channels.
Pass them directly to the orb without setting React state on each frame.
Metering never connects microphone audio to the speakers.

With the optional [gnani-ui](https://www.npmjs.com/package/gnani-ui) package,
pass the session to `VoiceAgent` to drive a planet with both audio channels.

```tsx
import { VoiceAgent } from "gnani-ui";
import "gnani-ui/styles.css";

// In Echo, replace the buttons with the full interface.
<VoiceAgent {...session} variant="vesper" />;
```

Ships as ESM with TypeScript declarations. ISC licensed.

# Gnani UI

React components and hooks for conversational voice agents. Use the full call
interface, render individual controls, or connect the hooks to your own design.
Both packages ship ESM and TypeScript declarations. Neither requires Next.js,
Tailwind, a Gnani account, or a specific voice provider.

![Voice Agent with its animated orb, call button and mute controls](docs/voice-agent.png)

## Voice Orb

The planets and live audio levels require version 0.2.0 or later. In a React
project, install both packages to connect the orb to the voice hooks.

```sh
npm install gnani-ui@^0.2.0 gnani-ui-hooks@^0.2.0
```

To try the planets from this repository, [run the workspace](#run-the-workspace)
and open the
[interactive orb](http://localhost:3000/voice-orb). Try the ocean planet
**Vesper**, the tilted clouds of **Uranus**, or the red storm on **Jupiter**.
The original liquid designs are still available, starting with **Ocean**.

![Vesper, Uranus and Jupiter rendered by the voice orb](docs/planet-orbs.jpg)

Compare **Listening** and **Speaking**, or choose **Use microphone** to move
the clouds with your voice. This preview reads the level locally without
recording or uploading audio. For a closer view, select **Full screen** and
then **Hide controls**. See the [design notes](docs/planet-atmospheres.md).

The standalone orb also accepts a volume getter from your own audio source.

```tsx
import { Orb } from "gnani-ui";

export function Planet({ readLevel }: { readLevel: () => number }) {
  return (
    <Orb
      agentState="listening"
      seed={11}
      variant="vesper"
      getInputVolume={readLevel}
    />
  );
}
```

Supply levels between 0 and 1. For agent speech, use `getOutputVolume`.
Passing the full `useVoiceAgent` result to `VoiceAgent` connects both channels.
The surface uses WebGL 2 or WebGL 1 and falls back to Canvas 2D when WebGL
is blocked. It respects reduced motion. See the [orb API](packages/ui/README.md#voice-orb).

## Install in a React app

Choose the command for your package manager. React 18.2+
or 19 and matching React DOM are peer dependencies. Use [gnani-ui](https://www.npmjs.com/package/gnani-ui)
for a controlled view and [gnani-ui-hooks](https://www.npmjs.com/package/gnani-ui-hooks)
for headless capture. You can install either package independently.

| Client | Install command |
| --- | --- |
| pnpm | `pnpm add gnani-ui gnani-ui-hooks` |
| npm | `npm install gnani-ui gnani-ui-hooks` |
| Bun | `bun add gnani-ui gnani-ui-hooks` |
| Yarn | `yarn add gnani-ui gnani-ui-hooks` |
| Deno | `deno add npm:gnani-ui npm:gnani-ui-hooks` |

Deno uses npm compatibility. In our Deno SSR test React reads `NODE_ENV`, so
the test grants `--allow-env=NODE_ENV`. Load the stylesheet through your web
bundler. Browser microphone APIs run only in the client.
[Deno 2.9 and later](https://docs.deno.com/runtime/reference/deno_json/#minimum-dependency-age)
wait 24 hours by default before installing a new release.

## Try a local voice turn

Import the stylesheet once in your app. This component records a turn and
plays it back without uploading audio. Press send to end a turn early.

```tsx
"use client";

import { VoiceAgent } from "gnani-ui";
import { useVoiceAgent } from "gnani-ui-hooks";
import "gnani-ui/styles.css";

export function Echo() {
  const { error, ...call } = useVoiceAgent({
    respond: async recording => recording,
  });

  return <VoiceAgent name="Echo" variant="vesper" caption={error?.message} {...call} />;
}
```

Replace `respond` with a function that takes a recording Blob and AbortSignal
and returns a Promise of a playable audio Blob. The hook sends the clip after
25 seconds or when the user presses send, then listens again after playback.
Ending a call releases the microphone and aborts pending work. For continuous
streaming, drive the controlled UI directly from your transport.

## Run the workspace

Use Node.js 22.14+ and pnpm 12.31.0. The development server builds both
packages, generates the registry, and watches TypeScript changes.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the [docs](http://localhost:3000) or [playground](http://localhost:3000/playground).
The default preview simulates a call. The Vite and Next.js examples record and
play audio locally. Use headphones and open them on localhost or HTTPS.

| Path | Contents | Command |
| --- | --- | --- |
| [apps/web](apps/web) | Documentation, playground, embed and optional Gnani API route | `pnpm dev` |
| [packages/ui](packages/ui) | VoiceAgent, VoiceOrb, CallControls and Waveform | `pnpm build:packages` |
| [packages/hooks](packages/hooks) | useVoiceAgent and useMicrophone | `pnpm build:packages` |
| [examples/react](examples/react) | Vite microphone and playback demo | `pnpm dev:react` |
| [examples/nextjs](examples/nextjs) | App Router client component | `pnpm dev:nextjs` |

## Local Gnani AI example

Copy [apps/web/.env.example](apps/web/.env.example) to `apps/web/.env.local`
and set `GNANI_API_KEY`. Restart `pnpm dev`, open the playground and choose
**Use Gnani AI**. Only use recordings you have permission to send. Live calls
use your Gnani account and may incur charges.

The [browser adapter](apps/web/lib/voice-client.ts) converts recordings to
16 kHz mono WAV. The [development route](apps/web/app/api/voice/route.ts)
uses the community `gnani-ai` SDK for Prisma transcription, an Evon reply, and
Timbre speech. Each turn is independent. The route only runs in development
with a configured key and local same-origin requests. Keep keys server-side.
Add application authentication, quotas and request limits before offering
any paid endpoint outside local development.

## Copy source with shadcn

Run `pnpm dev` here. In an initialized shadcn project, run the following.

```sh
pnpm dlx shadcn@latest add http://localhost:3000/r/voice-agent.json http://localhost:3000/r/use-voice-agent.json
```

Import `gnani-ui.css` from the generated UI directory and use the generated
component and hook imports. The files come from [registry.json](registry.json).
Run `pnpm build:registry` after source edits. Set its homepage to your public
origin when hosting the registry.

## Documentation platforms

- [Docusaurus](examples/docusaurus/voice-agent.mdx) uses an MDX page in a
  React project with both packages installed.
- [Mintlify](examples/mintlify/voice-agent.mdx) and
  [Fern](examples/fern/voice-agent.mdx) use a hosted iframe. Deploy the docs
  site, then replace the example origin with your HTTPS host. The
  [embed](http://localhost:3000/embed) runs a simulated call with no microphone.

## Contributing

Use pnpm in this workspace and keep the reusable packages framework-independent.
Run `pnpm pack:packages` to build local tarballs under `dist/`.
Run these checks from the root.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:install
```

Vitest mocks the paid SDK. Playwright uses Chromium with a synthetic microphone.
The install test needs pnpm, npm, Bun, Yarn Classic, Deno, tar, and internet
access for peer dependencies. It packs the local packages, serves them on a
temporary loopback registry, installs them into fresh projects, and renders the
component with each client. It never publishes a package.
After publishing, run `pnpm test:install --published` to install the exact
versions in the workspace manifests from the public npm registry and verify
all four orb variants and the audio level getters.
The temporary Deno project exempts only the two Gnani packages from its
minimum age check so the test can run on release day.

Community project. [ISC license](LICENSE).

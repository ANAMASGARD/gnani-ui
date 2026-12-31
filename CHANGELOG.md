# Changelog

## 0.2.0

- Added Vesper, Uranus and Jupiter variants to Voice Orb and Voice Agent.
  Audio drives the cloud layers, winds and traveling waves. The preview
  includes a full-screen presentation with optional controls.
- Replaced the SVG orb with a liquid WebGL sphere and Canvas 2D fallback.
- Added `Orb`, custom palettes, seeded patterns and live or manual volume controls.
- Added `getInputVolume()` to both hooks and `getOutputVolume()` to
  `useVoiceAgent`. Pass the session to Voice Agent to animate both channels.
- Added an opt-in local microphone preview and a standalone shadcn orb.
- Included a declaration for `gnani-ui/styles.css` so strict TypeScript projects
  can import the stylesheet without global CSS types.

## 0.1.0

- Added controlled Voice Agent, Voice Orb, Waveform, and Call Controls components.
- Added useVoiceAgent and useMicrophone for recording and turn-based playback.
- Added the Next.js docs, playground, optional Gnani AI example, and shadcn registry.
- Added Vite and Next.js consumers, Docusaurus MDX, and hosted embed examples for Fern and Mintlify.
- Added Vitest, Playwright, and installation tests for pnpm, npm, Bun, Yarn, and Deno.

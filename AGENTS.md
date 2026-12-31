# Gnani UI

- Run workspace commands with pnpm from the repository root.
- Keep Next.js and the Gnani SDK out of `packages/ui` and `packages/hooks`.
  Keep React as a peer and browser APIs behind a user action.
- Component and hook source also ships through `registry.json`. Update its
  entries when files move and regenerate with `pnpm build:registry`.
- Keep provider credentials in server-only environment variables. Tests use
  mocked SDK calls and synthetic media.
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` for code changes.
  Check browser behavior with `pnpm test:e2e` and packaging with `pnpm test:install`.
- For `/graphify`, invoke the graphify skill first.
- Use the cf CLI for Cloudflare unless the project has a Wrangler configuration.

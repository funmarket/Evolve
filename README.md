# EVOLVE foundation
A responsive TypeScript + React web shell. This independent first packet does not require production credentials or a database to show the shell.

## Local run
Requirements: Node.js 22.12+ and npm. Run at the project root:
```sh
npm ci
npm run dev
```
Open the URL printed by Vite. Check the project with `npm run check`. To preview the production bundle run `npm run build`, then `npm run preview`. A production static host needs a fallback to index.html for application paths such as /settings and /telegram.

## Workspace
- apps/web: sole UI, navigation, feature entry points and preference logic.
- apps/telegram: deployment-facade notes only.
- docs: packet scope and verification intent.

Open Settings by tapping the top-left avatar. System, Light, Dark, ten dark palettes, and ten interface locales are implemented. Browser storage holds only preferences. Arabic and Persian content use RTL; global controls retain their places. Home, Explore, Messages, Create and Profile expose honest empty/unavailable states where services are not wired.

No backend, database migration, actual account login or creation, uploads, Telegram bot sign-in, payments, or publishing are included. The next database-backed slice must own its schema, API and tests and must not persist product records in browser storage.

## Navigation update
The bottom bar has Home, Explore, Create, Gigs and Messages. Gigs opens the GigSwap entry with URL-backed Find Work and Find Talent views. Notifications opens from the top-right bell, with no fabricated unread count. Live listings and user notifications are not wired yet.

The bottom bar hides on downward scrolling and returns on upward scroll, at the top, or for keyboard focus. Scrollbar indicators are hidden on phones without disabling scrolling. Languages under Settings: English, French, Arabic, Japanese, Spanish, Russian, Portuguese, Mandarin (Simplified Chinese), German and Persian (Farsi). This is interface localization; it does not translate user content.

Action icon tones stay distinct across themes; new options **Pillars Dark** and **Carbon Dark** change the shell surfaces without recoloring every icon.

## Private-draft API foundation
The private-draft server types, repository, SQL migration and isolated database tests are documented in [docs/private-drafts.md](docs/private-drafts.md). This does not enable production sign-in or connect the web shell to live draft records.

## Web sign-in and private drafts
With approved EVOLVE development configuration, run `npm run dev` and `npm run dev:api` separately. See [web auth and preview](docs/web-auth-preview.md). The app still starts as a shell without configured auth/API. Nothing in this app writes drafts or users to GitHub.

## Production release tracking
See the [EVOLVE release plan](docs/release-plan.md) for the original master checklist, scope boundaries and verified status. The public development URL is not a production release.

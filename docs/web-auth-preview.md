# EVOLVE web authentication and preview

This slice wires the shell's private drafts to a Supabase email-link session. It does not implement publishing, ORIGIN evidence uploads, GigSwap transactions, live notifications, or Telegram login. `main` is still a README-only branch.

## Runtime boundaries

- Vercel builds `apps/web` from the approved branch, with SPA deep links and no-referrer policy. It only receives public `VITE_` config, not storage credentials or API/Postgres passwords.
- Supabase Auth emails a link and verifies the session. Use PKCE in the same browser that requested the link. Dashboard Site URL and allowed redirect must match the actual public web origin and `/signin`. Keep the standard Supabase confirmation link template for the hosted code-return flow unless the callback implementation is changed and retested. New-user confirmation and returning magic links each require a hosted delivery test.
- Railway hosts the one API. The server verifies the bearer with the configured Supabase Auth endpoint, reconciles the provider issuer/subject to a canonical EVOLVE account, and rejects inactive accounts. Account passwords are not managed by EVOLVE.
- The API has one approved web CORS origin and a restricted Postgres connection. It does not log tokens, draft bodies, or database connection errors containing credentials. The browser cannot call the private schema directly.
- Postgres migrations remain under `packages/database/migrations/`. Apply once and in order to the dedicated EVOLVE development database using privileged migration tooling, never Vercel frontend or auto-deploy-on-main. The dedicated API login must be neither owner nor BYPASSRLS; it is configured out-of-band, not in migration history, and sets the runtime role per transaction.
- No custom DNS is needed for provider-issued HTTPS URLs. Cloudflare is not needed until the approved media/edge slice. No developer secrets or URLs containing credentials belong in this repository or in chat.

## Local and hosted checks

Copy the two example env files at each app directory, then set safe development values locally. Run `npm ci`, `npm run check`, and run `npm run dev` and `npm run dev:api` separately. Without all browser config, sign-in/draft capabilities are not enabled. The API refuses to start without the selected DB schema and restricted credential.

Test after deployment: public web HTTPS loads, direct visits to the sign-in page survive reload, and API health returns OK. Then authenticate with real email test accounts, create and reopen a harmless private test draft, and confirm another account cannot see, list, or edit it. A local PKCE fixture proves integration wiring but not hosted email delivery, redirect settings, or account confirmation.

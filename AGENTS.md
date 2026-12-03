# Working on EVOLVE

- Use [the release plan](docs/release-plan.md) for the 46 planning gates and current implementation evidence. A mock, test fixture, successful build, or public staging URL is not a completed product stage.
- Target `funmarket/Evolve`, integration branch `foundation/web-shell`. Preserve README-only `main` until explicitly promoted. Start from the current remote commit, verify the exact change, and keep release changes separate from unrelated integrations.
- Preserve one frontend (`apps/web`), one API and one canonical account. `apps/telegram` adapts the host; it does not own product screens, commerce state or identity.
- An application module owns its writes, policies and storage. Cross-domain callers use contracts, not the other domain’s tables or infrastructure. Global Media owns byte lifecycle and delivery, not publication or evidence semantics.
- Forge drafts are private and are not ORIGIN registration, a public teaser, a portfolio endorsement or a financing offer. Those are separate, explicit actions. Do not send locked material to AI or put it on a public chain.
- Do not connect live financial rails ahead of the release gates. Telegram must not expose or promote Solana wallet actions; no redirects around platform rules.
- Baseline: `npm ci`, `npm run check`, mobile and desktop verification for visible changes, negative ownership checks for authenticated changes. Report hosted verification separately. Never publish secrets, real user fixtures, or raw private planning assets.

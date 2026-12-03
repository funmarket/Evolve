# Private drafts: provider-independent foundation (P1a)

This patch adds a versioned Identity/Forge schema, Forge application service, an owner-scoped PostgreSQL repository, and a Fetch Request/Response HTTP adapter. No production session resolver, API server/bootstrap, UI sign-in, wiring to the web editor, hosted database, Telegram bridge, or uploads are included. The existing web shell remains unchanged.

## Behavior

- `POST /api/v1/projects`: verified actor creates a private draft with bounded title and nullable summary. The server generates ID and uses the actor as owner. Reject caller-supplied owner, state, or unexpected fields.
- `GET /api/v1/projects`: list only the owner's drafts with bounded cursor pagination, sorted by newest update and ID. Cursor is a position, not a permission.
- `GET /api/v1/projects/:id`: owner sees their draft. A signed-in non-owner and an unknown ID get the same 404. An unauthenticated request gets 401 for known route shapes.
- `PATCH /api/v1/projects/:id`: save complete editable fields with `expectedRevision`. Return 409 for the owner's stale revision. A concurrent competing save cannot overwrite the winning version.
- Responses are private and no-store. The handler accepts no identity header or owner claim. It uses the injected Identity verifier interface. There is no production adapter that accepts fixture credentials. Do not retry POST automatically; durable idempotency is outside this packet.

## Authorization and deployment boundary

The repository filters by owner and independently sets a transaction-local actor ID used by PostgreSQL RLS. The future server must establish the actor from a verified credential, resolve its canonical account and validate account state before calling Forge. The browser must never obtain the DB runtime credentials or connect directly to these schemas. The runtime role must be non-owner and have no BYPASSRLS or privileged provider token; the test role has only the schema/table grants Forge needs. RLS context is set and consumed on the same transaction. Forced RLS is additional defense, not a replacement for verified actors. No live roles or grants are provisioned by this patch. Identity account database access is deferred until the credential adapter and role strategy are reviewed.

Use case: authorize actor → validate draft fields → call Forge application service → owner-scoped transaction and RLS → return bounded DTO. No data is written to a public projection or persisted in browser storage. No publishing, certification, deletion, uploads, company/funding or checkout flows.

## Verification and continuation

Run `npm ci` and `npm run check` from the repository root. `npm test` includes tests across the adapter, repository and an isolated PGlite PostgreSQL instance. Integration tests supply two explicitly labeled, test-only actors and a non-privileged database role. They check create/save/reopen, other-account and guest denials, body spoofing, stale revisions, pagination, missing DB context and input limits. They do not test email delivery, hosted PostgreSQL grants, sign-in cookies/tokens, browser editor or live Telegram behavior.

Next: approve a web auth provider and deployment roles, implement the verified actor adapter, then connect the visible draft flow through that adapter and verify real browser reloads for two authenticated users. Identity links, provider configuration and hosted migrations require separate explicit review.

## Follow-on: web email sign-in and editor

The authentication/runtime and browser editor are wired in the following slice. See [web auth and preview](web-auth-preview.md) for schema ordering, environment boundaries and hosted acceptance. The original provider-independent tests above remain useful, but runtime login is not enabled without environment configuration.

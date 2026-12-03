# EVOLVE internal AI foundation

This is not a chatbot and it does not introduce a user-facing AI route. The backend owns a provider-neutral advisory interface in `apps/api/src/modules/internal-ai/application/internalAI.ts`. Cloudflare plumbing is in the adapter and Worker, not in Forge, Lock, Passport, or Discovery. AI cannot mutate project/account/permission records, issue evidence, decide ownership, moderate accounts/content, send messages or move money. Consumers must not promote model output to decisions.

## Input and output boundary

- Domains pass a server-side record locator, not raw user text. A trusted resolver must re-check the authenticated actor, current record version, field-level AI consent, visibility and sensitivity before returning a permitted field. A signed-in account alone is not authorization to process a field.
- Closed, archived, draft, locked or classified project content and ORIGIN evidence are excluded. Published projects must allow the specific public description. Posts/opportunities require publish state and explicit `non_confidential` classification and AI consent. Messages are denied unless a domain explicitly resolves the exact sent field as non-confidential and separately authorized by the applicable participants; do not treat ordinary conversation access as consent.
- The Worker applies the same structural allowlist even if the backend is misconfigured. Model IDs and prompt templates are fixed. There is no arbitrary-prompt API, no model tools, no streaming, no browser credential, no allowed CORS origin.
- AI translation is not a supported operation. The backend rejects it before resolving source records, and the Worker rejects it before consuming inference budget. The application's existing interface locales and RTL behavior are independent of this service.
- Embed only the eligible field with BGE-M3; outputs are 1024-dimensional, returned without app-side normalization. Field revocation or a source revision change must invalidate any future stored projection/embedding. No vector database or downstream posting/matching worker is introduced by this foundation.
- Classification returns only an allowed category and weak candidate spam/scam or suspicious-link flags; malformed provider data fails closed. Quality and bias still need human/market testing.

## Cloudflare setup

The existing production `evolve` Worker (account ending `ec0`) is the service. `env.AI` invokes [BGE-M3](https://developers.cloudflare.com/workers-ai/models/bge-m3/) for embeddings and [Gemma 4 26B](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) for language/category/signal JSON. These model listings mark zero data retention; the app still must enforce confidentiality independently. There is no AI Gateway in this slice.

The Worker validates a dedicated bearer secret with fixed-length digest comparison before parsing JSON or consuming inference budget, and rejects browser-origin requests. It limits body and input size, requests one fixed model call, uses an 11-second response deadline and applies a [Cloudflare rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) of 20 requests/minute per location. This is not a globally exact spend cap; a timed-out upstream call might still complete/bill. Requests are not retried. Sanitized events only record task, outcome and duration (no source identifier, text, result, token, provider error or IP). Avoid enabling request-body collection or AI Gateway content logging later.

Only trusted server runtimes may configure `EVOLVE_INTERNAL_AI_URL` and `EVOLVE_INTERNAL_AI_TOKEN`. Do not prefix with `VITE_`, expose in logs, or store in Git. The API transport uses a 22-second deadline, bounded model input, no-store, no redirects and the exact `evolve.<account-subdomain>.workers.dev/v1/internal-ai` host shape. For rotation, generate a new dedicated secret in the authorized secret store and coordinate deployment order/rollback; never reuse a token from another service.

For repository validation (Node 22+ with dependencies installed):

```sh
node --experimental-strip-types --test tests/internal-ai.test.mjs
npx tsc -p apps/api/tsconfig.json --noEmit
npx tsc --noEmit --strict --target ES2022 --module NodeNext --moduleResolution NodeNext --allowImportingTsExtensions --lib ES2022,DOM apps/internal-ai/src/worker.ts
```

## Initial verified rollout (2026-12-03)

Historical evidence below describes the original rollout; it does not imply translation remains enabled in the current source.

- Existing Cloudflare account `bd134340ad296ed6e799cfde0a6daec0`, Worker `evolve`, production deployment `8b94d9d7-7a79-4750-93d3-62493752c60c` serves version `8656f4d0-649d-45c6-8d08-7a53a7a4c143` at 100%. Bundle SHA-256 `fc3aef7973b3d3189212f1f0fdaf0e36a896939ebf25f207b97acce143b11a17`. Live binding readback: `AI` (Workers AI), `AI_LIMIT` (Rate Limiting), dedicated encrypted `EVOLVE_INTERNAL_AI_TOKEN`. Dashboard SMTP, DNS, custom domains, and the Git build trigger were not changed.
- Confirmed no account zones or Evolve custom-domain routes before enabling this Worker's existing tenant hostname only. Preview URLs remain disabled; this endpoint requires service authentication and never offers a user-facing AI UI. Observability readback confirms application logs on, invocations and traces off, query string redaction on.
- Live tests used synthetic data only. No token: 401; browser Origin: 403; wrong method: 405; private draft/ORIGIN input: 400 before inference. Spanish translation, 1,024-component BGE-M3 embedding, English detection, and category design all returned HTTP 200, advisory shape, and no-store. A Node process exercised the backend adapter through the Worker on one synthetic French translation; the returned revision and verbatim original were preserved separately. One live categorization attempt failed closed with 503 and the targeted retry succeeded. A shell proxy attempt also timed out; the app has no automatic model retry.
- Added the two dedicated environment values to Railway `EVOLVE API` development with `skipDeploys`; readback verified their names. No other values or application deployment were modified. No user record resolver, background jobs or UI features are enabled by this change. Do not claim application translation, persisted vector search, moderation, or end-to-end consent revocation are live.
- Rollback: disable the Worker hostname (keep previews disabled), then restore the prior AI-bound template version `497e3a63-dec3-43aa-b088-40a54e37e1a3` at 100% (prior deployment `c757a66a-e9b9-4be3-86a8-d22db1f3fa59`) if needed. Coordinate secret removal/rotation independently. The existing main-based Cloudflare Git build is intentionally unchanged; do not route it onto this adapter until explicitly wiring reproducible deployment from the Worker directory.

## Translation retired (2026-12-03)

- Source `8fb374b9329f0776c04bcec3cc56ee636f7013fc` passed [CI 47041065321](https://github.com/funmarket/Evolve/actions/runs/47041065321). Tests explicitly reject translation before record resolution and before any model call, and still exercise the other advisory tasks.
- Existing `evolve` Worker now serves version `051c1917-da2c-4582-af60-80abd98cd220` at 100% under deployment `de7be276-8da0-492f-94ad-07cc0d5e2ea2`, bundle SHA-256 `a0e998c727378353b2858bf138e135d56c66076c4b1773490a3415110cd71b14`. Read-back confirms existing AI, rate limit and encrypted bearer bindings. Unauthenticated POST returned HTTP 401. Authenticated inference was not re-run during this version swap. No secret rotation, new public route, locale change or billing change.

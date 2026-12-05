# EVOLVE release plan

## Authority and baseline

This register reconciles the owner-supplied **EVOLVE Master Planning Handoff** (2 December 2026) with later owner decisions and the live project. It preserves the original 46 checklist entries. The original widget counted items **reviewed**, not implementation. Evidence below is separate from that counter; an open item is not implicitly approved or complete.

Baseline: `foundation/web-shell` at `6c65a14939a3c589f58eb8895fb5b0db1ae31ddf` (prior to this release-planning packet); `main` remains README-only. [Staging](https://evolve-funmarket-dev.vercel.app) is publicly reachable, not a complete beta. Vercel hosts the web UI, Railway the API, Supabase canonical PostgreSQL and Auth. Two disposable real Supabase accounts verified live private draft creation, edit, reload and denial for the second account; those fixtures were removed. Live callback allowlisting is verified; public mail delivery is not. Supabase's default mailer does not support public signup. No new AI/media infrastructure, native app, contracts or chain integration was deployed by that baseline.

## Product and visual guardrails

- **EVOLVE** is the working platform name. **ORIGIN** is a distinct evidence record/certificate, not a second app, patent, guarantee of ownership or statement of originality. The provided EVOLVE rising-E lockup is a candidate, not trademark clearance. The profile and mobile screenshots guide the clean visual hierarchy; older ORIGIN/NEXORA/NEXUS screens are references, not names, page order or content to copy.
- Mission: help independent creators, developers and designers find opportunity, funding, paid work and collaborators without being required to reveal their work. Preserve the six pillars: Create, Discover, Work, Grow, Connect and Trust. Don’t put six pillar buttons in the bottom bar.
- The Product Owner-approved mobile order supersedes the earlier Create tab: Home, Explore, Cast, Gigs, Messages. Create stays in the existing left account drawer and a compact Home card beside a separate ORIGIN action. Profile and Settings stay in the avatar drawer; language/appearance stay under Settings. Notifications stay in the header. Mobile navigation hides on downward scroll and returns upward. English, French, Arabic, Persian, Japanese, Spanish, Russian, Portuguese, Simplified Chinese and German are in the shell. Arabic/Persian reverse content only, not chrome positions. Keep Evolve-native palette labels and independently colored icons.
- Flagship launch outcome: an independent builder finds a paid gig and completes a protected milestone without publishing private work. The first pilot is one fixed-price GigSwap agreement, not a broad marketplace or a real-money launch. Profiles and Link support discovery and coordination; private drafts, ORIGIN and contact consent stay independent.
- First journey: private Forge draft → separate ORIGIN registration → creator-approved teaser or scoped grant → relevant company request. No draft or evidence counts as public just because it exists. ORIGIN preserves exact bytes or an explicitly provided local fingerprint, history, trusted signing/time evidence and authorized verification. Public verification must not reveal confidential metadata, guessable private hashes, original files or contributor identities without permission.
- Second journey: close a pitch without publishing the work → explicitly choose which contribution credit can appear on Passport → make eligible hiring contact possible. Default: no public credit. Represent the type of evidence and the creator’s role, not ownership inferences. A withdrawn credit stops being exposed on EVOLVE; do not promise to retract copies already taken by a recipient. Original evidence, public disclosure consent and pitch lifecycle remain independently owned.
- Cloudflare is a candidate for R2 and the internal LLM adapter. Keep locked or private drafts out of model input by default, with no AI authority over identity, grants, money, moderation outcomes or proof. A failed Cloudflare Worker build from README-only `main` is not a reason to switch web providers or populate `main`.

## Execution phases and checkpoints

| Packet | Smallest useful outcome | Evidence required |
|---|---|---|
| Identity, shell and entrance | Home becomes a daily-use social surface; the compact creation card preserves real private drafting, not a misleading registration. Discovery remains separate; unfinished screens remain honest. | Home render and configured/unconfigured coverage, phone/RTL browser test, route guard and exact-head CI. Final naming and reachability must be tracked independently. |
| Access and proof | Identity resolves a permissioned creator; Forge owns the draft/project, Lock owns ORIGIN and explicit disclosures, Global Media owns protected bytes. | Immutable registration, protected originals and derivatives, read-back of granted fields, no discovery leakage, cross-account denials, revoke tested. Add no tables until domain/contract/policy is specified. |
| Closed-pitch credit | Close a pitch without republishing work; let the correct contributor opt into a minimal Passport credit and accept a hiring inquiry. | Consent, default invisible state, claim ownership, proof-boundary labels, revoke and no-leak tests across Passport, Explore and Gateway. |
| Discovery and work | Publish only opt-in public records; connect company opportunities to permissioned creator contact; enable GigSwap hiring and contract milestones. | End-to-end create/read/update, eligibility, two-sided acceptance, loading/empty/error states and negative permission tests. Financial capabilities stay disabled until individually eligible. |
| Settlement | Solana is the requested chain for eligible ordinary-web GigSwap escrow. Keep agreement state, chain settlement and ledger reconciliation separate; devnet before mainnet. | Threat model, independent program review, deployment/upgrade and key governance, exact-amount balanced journal, replay/idempotency, timeouts/disputes/refunds, confirmation/finality and reconciliation, legal/provider eligibility. No real-funds custody or rollout based solely on feature tests. |
| Release | Validated beta, public email delivery, operational readiness and eligible native builds. | Real cohorts plus measure results, rollback/recovery drill, monitoring, verified backups, provider/domain settings, accessibility and multilingual checks on live endpoints. |

Under [Telegram’s blockchain guidelines](https://core.telegram.org/bots/blockchain-guidelines), Telegram Mini App wallet/asset flows are restricted to the permitted TON/TON Connect scope. Keep Solana features unavailable and unpromoted inside Telegram, enforce host eligibility server-side, and never add a link or switch to evade these restrictions. Continue using the same frontend/backend and canonical account. A regular web release does not establish Telegram or app-store eligibility.

## Original master checklist and current evidence

`Partial` means a bounded code, spec or hosted result exists; it does not mark an original review item done. No placeholders are credited as implemented. Read the release gates above with each row.

## Stage 0 — Product identity

| Original item | Current evidence |
|---|---|
| Approve final brand name after clearance | Open: working name only; trademark clearance pending |
| Approve logo direction and positioning | Partial: positioning established; final logo and seal not cleared |
| Approve product mission and audience | Decided: creator-first opportunity, privacy and post-pitch credit |
| Approve six product pillars | Decided: organizational pillars retained; product coverage open |

## Stage 1 — Universal shell

| Original item | Current evidence |
|---|---|
| Finalize mobile bottom navigation | Partial: Home, Explore, Cast, Gigs, Messages implemented and local browser-verified; hosted revision not promoted; Cast mechanics still open |
| Finalize extended application menu | Partial: avatar drawer live; scoped destinations and capability rules incomplete |
| Design all six themes | Partial: shipped palettes supersede historic six-theme candidate sets; contrast certification open |
| Finalize global component styles | Partial: shared styles; full component states and acceptance open |
| Define localization and RTL behavior | Partial: ten locales; full coverage and RTL acceptance open |
| Define Web/Telegram shared runtime | Partial: shared web entry; Telegram sign-in and session linking open |

## Stage 2 — Page-by-page specification

| Original item | Current evidence |
|---|---|
| Welcome, sign in and onboarding | Partial: configured email callback and draft route; real public mail and onboarding open |
| Home and social feed | Partial: compact Home and a gated text-only Pulse slice verified locally; Following, Worlds and hosted acceptance remain |
| Explore and discovery | Partial: discovery route; no public or private indexes wired |
| Profile and Passport | Partial: [named Passport credit and hiring contact](passport-credit.md); staging API/browser fixture verified; [private cover](passport-profile-media.md) passed hosted acceptance; optional private professional details passed hosted acceptance; visitor profiles, credentials, work history and company media remain open |
| Forge and project details | Partial: [private Forge lifecycle](forge-lifecycle.md) staging API/DAL and published web bundle verified; ORIGIN and Passport are separate gates |
| Lock and confidential access | Partial: [ORIGIN registration and named-account grant controls](origin-registration.md); staging API grant/revoke, signed receipt and separately opted-in funding inquiry verified |
| Gateway and companies | Partial: staging named funding inquiry verified; company verification, onboarding and open opportunities remain out of this slice |
| GigSwap and Contracts | Partial: Gigs shell only; hiring, milestones and contracts not connected |
| Spark and ICL | Open: support and launch lanes |
| Deals and Capital | Open: partnership, investment and deal protections |
| Messages, Worlds and Live | Partial: canonical Link and Worlds delivery open; Cast is a subordinate feature, not a 47th gate; Live remains open |
| Gaming and Crypto | Open: separate strands; rollout eligibility open |
| Governance and administration | Open: permission, audit, appeals and operations |

## Stage 3 — Canonical technical blueprint

| Original item | Current evidence |
|---|---|
| Finalize domain ownership | Partial: Forge/Identity owners; broader capability map open |
| Define database model and relationships | Partial: schema and migrations for Identity and Forge only |
| Define API contracts and authorization | Partial: private draft API, bearer verification and RLS |
| Define Global Media rules | Partial: [Global Media](global-media.md) has local Passport lifecycle and private R2 adapter; private Standard R2 bucket and signed staging adapter verified with both public access routes disabled; Passport private-avatar acceptance verified as scoped below; other media remain open |
| Define financial and blockchain boundaries | Partial: web Solana direction, Telegram restriction and mainnet gates |
| Define internal AI workflows | Partial: [authenticated Cloudflare adapter](internal-ai.md) with all four synthetic hosted operations and privacy denials verified; no user workflow, downstream matching or moderation enabled |
| Define integration and acceptance tests | Partial: private-draft and shell checks; broader acceptance open |

## Stage 4 — Engineering foundation

| Original item | Current evidence |
|---|---|
| Create independent repository | Verified: independent funmarket/Evolve repository |
| Establish modular monolith | Partial: current API uses per-module architecture; remaining domains open |
| Establish architecture enforcement and CI | Partial: CI typechecks/tests/builds; architecture gates incomplete |
| Configure isolated infrastructure | Partial: isolated development web/API/database; release readiness open |
| Implement shared Web/Telegram identity | Open: verified Telegram init data and explicit linking |
| Implement application shell and media foundations | Partial: app shell implemented; Global Media foundation deployed on isolated staging for private Passport avatars only; other media capabilities are open |

## Stage 5 — Feature implementation

| Original item | Current evidence |
|---|---|
| Implement approved vertical slices | Partial: private draft flow exists; remaining verticals open |
| Verify every frontend/backend/database connection | Partial: hosted draft flow only; full wiring incomplete |
| Complete security and permission testing | Partial: isolated draft ownership check; broad threat review open |
| Complete responsive and multilingual verification | Partial: shell locale support; cross-page acceptance open |
| Release only eligible and verified financial capabilities | Open: financial actions unshipped and gated |

## Stage 6 — Release and growth

| Original item | Current evidence |
|---|---|
| Private beta | Open: staging is not a recruited beta |
| Recruit real companies and creators | Open: no confirmed cohort |
| Validate opportunity matching | Open: no live matching cohort evidence |
| Measure retention and successful collaborations | Open: reliable metrics need live cohorts |
| Prepare Android and iOS releases | Open: no production native builds |

Current delivery order: Home/navigation → Pulse → Link/Messages → Notifications → Worlds → Cast. Continue the company verification and Permissioned Discovery staging gates independently; finish both before Gateway & Scout. Then continue GigSwap → Contracts → ledger/Solana Devnet → Spark/ICL → remaining approved features. Keep the private Passport avatar gate scoped; broader Global Media stays open until its own hosted evidence exists.

**Global Media staging evidence, 2026-12-03.** Candidate `ae38c088a26512aa35ac1cc0cd765f5b397a3db4` passed [CI 47034152722](https://github.com/funmarket/Evolve/actions/runs/47034152722). In EVOLVE staging Supabase, migration `evolve_0008_global_media` is recorded as `20261203044003`; verified forced RLS, three ownership policies, the Passport owner-scoped FK, no `anon`/`authenticated` schema usage, no anonymous cleanup execution, and zero assets. Cloudflare management API verified Standard/WEUR bucket settings and synthetic PUT, listing, overwrite, deletion, and zero residual probe keys. The connector did not return object bytes and lacked token-management permission. This is not signed S3 adapter/byte-read-back evidence, an app authorization test, or the orphan reconciliation gate. The initial checkpoint used staging API/web revision `d76bf055b1d4c64583442b0ff279d7cb3a8d55f5` with uploads off. The later hosted rollout and exact checks follow below. Public media, confidential documents, video and original evidence storage are separate, unverified capabilities.

### Hosted private media acceptance evidence

- Exact application revision `3896aea036761e6577c0ab225fc776c2ff309230`, [CI 47037049167](https://github.com/funmarket/Evolve/actions/runs/47037049167). Railway private storage preflight `860c1607-542c-4d58-95b8-c19274b0ae1e` passed signed S3 writes, exact-byte reads, denial of unsigned reads, overwrite, and deletion with both upload flags off. The temporary command was removed after verification. Signed endpoint access did not enable a public bucket.
- Private Passport avatar staging rollout: Railway `54b70498-d4df-48a1-9f3f-7b3a2eb5706f`, Vercel `dpl_Anhc9mPaMqUh1jUieM4ung1cWhBJ`, same revision. Actual hosted Chromium at 390px used two disposable real Supabase session tokens (no Supabase or EVOLVE network mocks). Upload/render/read, anonymous denial, second-account denial, invalid image rejection with the prior bytes intact, valid replacement and explicit removal passed. Forge private lifecycle, fingerprint-only ORIGIN receipt/grant/revoke, and consented Passport credit and inquiry regressions passed. The browser test did not re-test production email delivery.
- The hosted sweep removed the retired assets: observed four uploaded keys after replacements/removal, then no fixture media records or avatar keys remained. Two QA users and dependent fixtures were removed. The initial hosted browser test did not intentionally trigger an R2 write rejection; the separate hosted pre-deploy failure fixture below closes that distinction.
- Scope stays private Passport avatars only. Public media, confidential documents, video and exact original evidence storage are not implemented or accepted. ORIGIN remains fingerprint-only. This is not production release clearance or a scheduled-cleanup SLA on sleeping Railway.

**Internal AI scope update.** AI translation is removed from the server protocol and Cloudflare Worker. Existing interface locales and RTL rules are unchanged. Matching/embeddings, language detection, and advisory categorization remain internal and privacy-gated. See [Worker rollout evidence](internal-ai.md).

- **Global Media foundation acceptance passed for the private Passport avatar slice.** Railway pre-deploy `8cfde7da-90da-4c8c-9e5c-a54a8a743b75` on `c9032c53f6fc94086c3befc0cb209d727e6dc7e0` ([CI 47041465431](https://github.com/funmarket/Evolve/actions/runs/47041465431)) verified with real R2 and staging Postgres that the first replacement derivative was stored, a conditional provider write was rejected (HTTP 412), and the previously saved reference and exact bytes remained intact. The probe affected only a disposable fixture. Verified zero objects under its prefix and zero fixture rows after cleanup. Removed the temporary pre-deploy command; replacement staging API `ed097847-e4ff-4d02-8493-5136cedfe946` passed health checks. Nothing beyond private Passport avatars is enabled by this gate.

**Original company track prerequisite (still applies):** [Organizations staging packet](organizations-foundation.md), then Permissioned Discovery, then Gateway & Scout. No company feature is credited as delivered by this planning packet. The social delivery track does not bypass or wait globally on these independent gates.

### Private Organizations foundation passed on staging

Exact staging application revision `81fbac6aa153991a550baf53da95d0d0824b89ae`, [CI 47043213896](https://github.com/funmarket/Evolve/actions/runs/47043213896), Railway `47380fe9-98ef-4841-8c6c-11501913c5b1`, Vercel `dpl_77t19U41BjVeVnFqQpJ5MsGfUTyP`. Staging Supabase records `evolve_0009_organizations_foundation` version `20261203053249`; both company tables have forced RLS, anon and authenticated have no schema usage, and app runtime cannot update verification. Hosted Chromium at 390px used two disposable real Supabase sessions; private creation, anonymous and unrelated denial, pending name-only disclosure, named acceptance/read, denied editing, revocation and no horizontal overflow passed. Both fixtures and their company/invitation were removed. Company verification, reviewer tools, directory and downstream opportunity workflow are not part of this tranche.

Company track: verify the revised company verification workflow on staging before [Permissioned Discovery](permissioned-discovery.md). Do not call company verification or Gateway/Scout delivered.

### Hosted private professional details acceptance

On 2026-12-03, [staging Passport](https://evolve-funmarket-dev.vercel.app/profile) served revision `c67975f229b7294faff21b5809d229aae168441b` ([CI 47156373631](https://github.com/funmarket/Evolve/actions/runs/47156373631), 85 tests passed). Railway deployment `84b7ce04-e1b4-413e-a33a-057e38765011` was successful; Vercel `dpl_HpAPeAyd59nX1e3vnYECumpLJCsR` was Ready with the staging alias. Staging migration `evolve_0018_passport_professional_details` is recorded as `20261203171417`; forced owner-only RLS and no direct anonymous/authenticated reads were confirmed. Hosted API and Chromium with two disposable accounts verified optional About, Skills, HTTPS portfolio links and Availability, owner-only save/preview/reload, guest and cross-account denial, no crossover into the credit response, canonical drawer identity, and no horizontal overflow at 320/360/375/390/393/412/430/1280 px. Synthetic values were cleared afterward. Visitor profiles, credentials and GigSwap work history remain open. No production or main deployment was made.

### Hosted Passport cover acceptance

[Staging Passport](https://evolve-funmarket-dev.vercel.app/profile) ran the private cover workflow at `f17104370bf7fe522ad677eacce2d762572b4d6d` ([CI 47146486300](https://github.com/funmarket/Evolve/actions/runs/47146486300)). Railway `40c227a8-c0a1-419b-97c8-3d69f0c83750` and Vercel `dpl_Ezi4rG33VSU7CVGPF8gxnBD8fbck` served that revision. Staging migration `evolve_0017_passport_cover` was recorded as `20261203161544`; it was independently dry-run against staging's 0001–0010 chain, and 0011–0016 remain unapplied. The hosted API passed real R2 read/write, anonymous and signed-in outsider denial, replacement and removal, and preservation of the previous bytes after an invalid replacement. Chromium with two disposable hosted accounts passed upload, reload, replacement, durable removal and outsider denial at 320/360/375/390/393/412/430 px. Existing avatar preservation and provider write-failure recovery were tested locally; this tranche does not enable visitor sharing, company media or public buckets.

### Company verification and Permissioned Discovery candidates

Isolated staging runs independent company verification on Railway `4ed9ff38-3465-48d9-903c-ae04d848bcc5` at `b61c6924c1fc1b70027d01217100ffcdd9ef83ee` ([CI 47122955899](https://github.com/funmarket/Evolve/actions/runs/47122955899)), with Supabase migration `evolve_0010_organization_verification` recorded as `20261203141614`. The [staging Organizations panel](https://evolve-funmarket-dev.vercel.app/organizations) serves Vercel `dpl_F5K4H6yPJn7dHQ3eVvDeeK8piVYX` at `53a2e5dda75407407c2201111c6c1c973473ee6a` ([CI 47130964104](https://github.com/funmarket/Evolve/actions/runs/47130964104)). Hosted API and Chromium exercised private application, guest and outsider denial, self-approval denial, independent authority evidence, approval and revocation with disposable identities. On the final hosted frontend the owner and reviewer decision form passed 320/360/375/390/393/412/430 px without horizontal overflow. Registry extract links containing `#` remain unsupported by design of the current API: the localized form now explains the official homepage and separate registration number and blocks fragment URLs before submission. The official RNE homepage format submitted with a synthetic identifier. No real company was verified and no permanent reviewer access was provisioned. Owner review is still pending; `0011` and downstream Discovery are not enabled. See [verification procedure](organization-verification.md) and [Permissioned Discovery](permissioned-discovery.md).

**Creator preview follow-up (local evidence only).** Permissioned Discovery now uses the same four-field teaser card for creator preview and company review. Creator consent is still explicit and resets on edits. The company reference hint and ineligible-company state are available in all ten interface languages. Chromium at 390px with a fixture transport verified preview, consent/edit behavior and Arabic/Persian mixed direction; the isolated PostgreSQL-compatible SQL+HTTP test verified that a personal reference cannot create a teaser. Local `npm run check` passed (66 tests, web/API typecheck and web build). This does not change the required independent company-verification and hosted Discovery acceptance sequence or enable the feature.


## Product priority correction: daily social use and Cast

The [social foundation delivery plan](social-foundation.md) records the approved navigation and delivery order, separately from measured implementation. Preserve verified Forge, ORIGIN, Passport, scoped Global Media and Organizations. The approved social track adds no auto-publication from draft or evidence records, no duplicate chat engine, and no additional checklist gate. Track Cast under Stage 2 (Messages, Worlds and Live) and its acceptance evidence under Stages 3–5. VoteUp is a proposal within Worlds, not an accepted feature or a financial decision mechanism.

- [ ] **Home/navigation:** Compact Create/ORIGIN plus reachable authorized destinations. Translation, Arabic/Persian content-only RTL, mobile scroll, existing creator flow and shell acceptance.
- [ ] **Pulse:** Persisted, authorized posts, comments, reactions, bookmarks and sharing. Distinct For You, Following and Communities views; real load/error/empty states. Private drafts and evidence never enter the feed automatically.
- [ ] **Link and Notifications:** Canonical conversation and delivery policies; durable recipient-scoped events, badges/read actions and destinations that recheck current authorization. No notification previews of private text.
- [ ] **Worlds:** Public/private membership and roles, invite/request lifecycle, channel configuration, moderation and integration with Link/Pulse. VoteUp proposal needs its own permission and abuse acceptance.
- [ ] **Cast:** 240-character anonymous bottles, one global pool, server-controlled 12-hour float and 3-hour new conversations, atomic pickup + Link thread + first message, scoped realtime, mutual reveal, protected media, block/report and cleanup. Test report submission just before expiry: normal participant access closes, while authorized moderators can review only minimum evidence retained under the filed-report policy. Native Cast eligibility is a separate open distribution gate; approved web work can continue independently. See [Apple App Review Guideline 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content).

Report each accepted slice against an exact source revision, CI run, deployment revision, actual persistence and hosted behavior. Do not use illustrations, fixture content, or disabled routes as production evidence.

### Local implementation evidence: Home / Cast navigation and Pulse text slice

- Home renders a compact creation card; Create opens the existing private draft path and is also available in the left drawer. ORIGIN opens the existing private project and evidence workspace; it does not issue a receipt. The bottom bar opens the Cast destination in the third slot; it says clearly that sending/pickup are unavailable. Header, notifications entry, 10 locale options and scroll navigation remain.
- Pulse has separately gated web and API paths, plus migration `0012_pulse_foundation.sql` (new tables, policies and grants; not applied on staging). Intentional text posts and replies, owner removal, per-account bookmarks, reversible reactions and sign-in-gated share links persist in the isolated PostgreSQL-compatible fixture. The public projection is to active signed-in EVOLVE members only and accepts no private draft, evidence, real-account or company identifiers. Posts use generic member presentation until opt-in profile references are defined.
- A desktop and phone Chromium run drove the web UI against the real local HTTP handler and disposable database using two synthetic authenticated actors (not real hosted Supabase sessions). Verified reload persistence, post deep link, guest denial, reply, reactions, bookmarks, owner removal, no horizontal overflow and Arabic/Persian content-only RTL. CI and hosted acceptance are tracked separately. Following and Communities are honest unavailable states; not live feed projections.
- Next product gates: Link ordinary private messaging, durable notifications, Worlds and VoteUp, then Cast's actual bottle and anonymous inbox lifecycle. Before wider Pulse rollout, test authorized profiles/project references, abuse controls and membership/visibility. Keep staging `0010` company verification then `0011` Discovery on the independent track. No hosted rollout, flag, media or migration change in this packet.

### Local implementation evidence: ordinary Link direct messaging

[Link foundation](link-foundation.md) adds the first canonical, gated conversation scope. Opt-in Link references, named requests, recipient-only consent, text messages, idempotent retries, bounded reads and reciprocal block/unblock passed isolated SQL/API checks. Chromium on desktop and mobile drove two synthetic users through request, accept, send in both directions, reload, outsider/signed-out denial, block and unblock; Arabic/Persian content direction stayed separate from navigation. No hosted claim: migration `0013` and both Link flags remain unapplied/off on staging. This slice uses refresh, not realtime, and does not deliver unread state, durable Notifications, identity presentation, Worlds/Contracts/Cast channels or protected attachments. The next social packet is recipient-scoped durable notification/read state; keep hosted Link acceptance and company verification on their separate staging gates.

### Local implementation evidence: in-app Link notifications

[Notifications foundation](notifications-foundation.md) adds durable, typed recipient-only direct Link notices and the real unread bell count, list and mark-read behavior. No private message text or actor identity appears in the projection, and a forwarded or stale destination rechecks Link authorization. Local SQL/API/browser evidence covers atomicity and deduplication, recipient scope, read transitions, block/revocation and RTL. Migration `0014` and both Notifications flags remain unapplied/off on staging; no realtime, email, push, ORIGIN/Gateway/Passport/Worlds/Cast events or hosted acceptance claimed. Next social implementation priority: Worlds membership and channels, preserving the single Link backend.

### Local implementation evidence: Worlds membership and visibility

[Worlds foundation](worlds-foundation.md) implements a gated public/private community membership slice: opt-in public directory, expiring one-use private invitation codes with mandatory owner approval, role-bound reviews and audited revocation. Nonmembers cannot read private metadata or use a code as a grant. The isolated SQL/API and local desktop/phone browser checks exercised owner, pending, member, revoked, outsider and guest states. Migrations `0015` and `0016` are unapplied, both feature flags remain off, and hosted acceptance is open. No channels, community posts, VoteUp, Drift rooms or working Cast are credited. Link remains the sole message authority; see [Cast and Drift boundaries](cast-drift.md).

### Local-only Drift room membership

[Drift membership](cast-drift.md#local-membership-implementation) adds one
standing room and internal join, nickname change, session and leave commands
using the canonical Link message store and delivery grants. Disposable
database tests cover anonymous projection, duplicate nickname denial,
historical nickname protection, leave/expiry/suspension, outsider and browser-role
denial, and subsequent Link read/send denial. This is not browser or hosted
acceptance. Migrations `0019`–`0020` were not applied to staging. Drift UI,
profile eligibility, realtime, reports, media and Cast remain open; no release
gate closed.

### Local-only Drift reference UI and text pilot

[The reference room walkthrough](cast-drift.md#local-reference-room-walkthrough)
adds the gated room and real Link text delivery. Local `npm run check` passed
with 94 tests; synthetic two-account Chromium exercised the text lifecycle,
phone-width and desktop layouts, Arabic direction and simulated composer
viewport. Actual phone keyboard, native Telegram and hosted acceptance
remain open. No hosted rollout or release gate closed.

### Local-only Cast pool

The [shared Cast pool](cast-drift.md#local-only-shared-cast-pool) supports
internal launch and per-viewer availability. Tests cover server expiry,
character limit, idempotency, pacing, authorization and exclusion of the
caster and blocked pairs. The local check passed 96 tests, type checking and
build; 21 ordered migrations replayed in a disposable database. No pickup,
UI, hosted migration, deployment or release gate closed.

### Local-only atomic Cast pickup

[Cast pickup](cast-drift.md#local-only-cast-pickup) ports the reference behavior
into one Cast/Link transaction. Local `npm run check` passed 100 tests, types
and build; two independent connections to an isolated PostgreSQL database
proved one winner, rollback, and retry without consuming a second bottle.
No browser or hosted acceptance, new API, or release-gate closure.

### Local-only Cast launch and pickup screen

[The gated Cast pilot](cast-drift.md#local-cast-launch-and-pickup-screen)
passed 102 local tests, type checks and build. The two-user Chromium run
exercised a real launch and pickup over HTTP against disposable persistence.
All 24 migrations replayed on isolated PostgreSQL; claim competition,
rollback and retry still passed. No hosted deployment or release gate closed.

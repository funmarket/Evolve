# Cast bottles and Drift rooms

Cast and Drift are separate experiences on a single application backend. Neither is delivered by the artwork or by the Cast entry in the bottom bar.

- **Cast** owns explicitly submitted bottles, the global pool, availability, expiry, atomic first eligible pickup, and the initial conversation contract with Link. The reference composer uses a 240-character count, 12-hour badge, Cast a Bottle and Floating tabs, an explanation panel and one clear submission button. Follow that hierarchy using the existing shared control styles. Do not show a pretend count, placeholder messages, or an enabled submission button before the API is verified. The approved image is decorative Cast artwork; the violet outline bottle remains the nav glyph. Scope access and consent in Link, not in image or browser state.
- **Drift** owns standing room policy, room-scoped pseudonyms and alias editing; **Link** will own group message storage and delivery. **Worlds** owns any community membership used for room eligibility. Never fork a chat backend or send users into client-controlled database policies. Implement state/expiry server-side. Keep room presence, replies, reactions, text and restricted photos/voice as individually tested features. Require reporting/blocking and permission-checked subscriptions before real hosted use.
- The [VQULTIMATE group view](https://github.com/funmarket/VQULTIMATE/blob/5401feb25bd08ee69e98a776bfbba1ffed86b6b1/src/components/drift/DriftRoomView.tsx) uses standing rooms, per-room alias sessions and independently expiring messages; the [alias editor](https://github.com/funmarket/VQULTIMATE/blob/5401feb25bd08ee69e98a776bfbba1ffed86b6b1/src/components/drift/DriftIdentityModal.tsx) lets the person edit/reroll an alias, choose color and select M/F. That source permits optional gender and defaults a selection. The new EVOLVE requirement is a deliberate, self-declared Male/Female value in profile onboarding, independent of the editable room alias. Do not infer or default it or expose it on public Passport. Whether a gender label is visible within a room, existing-account onboarding behavior and edit/privacy handling need an explicit disclosure design before wiring. Do not broadcast identity, profile details, credentials, or raw account/alias linkage. The VQULTIMATE source is product reference only, not a deployed policy template.

Acceptance: verify actual server creation, retrieval, guarded transitions, multi-account privacy, realtime expiry, rate limits and moderation for each feature before enabling. Use safe synthetic tenants first and a separate hosted acceptance gate. Preserve the 46-item plan and modular ownership.

## Local membership implementation

Migrations `0019` and `0020` provide internal Link room text delivery and
provision a single standing Drift room in an isolated database. Drift chooses
the room and asks Link to grant or revoke delivery in the same transaction.
The internal adapter always takes its actor from canonical Identity; commands
never accept a target account or room from the client. An active member can
join using a temporary nickname, retrieve their session, rename without
extending it, and leave. The local membership lifetime is three hours.
Case-insensitive conflicts also reserve visible message aliases until those
messages expire, so another member cannot immediately take an old nickname.
Leaving revokes further reads and sends; it does not erase prior messages.

Still gated: no Drift HTTP routes or UI, profile eligibility/disclosure,
presence, realtime, reports, attachments, or Cast bottle pickup. No staging
migration or rollout. Tests use a disposable PostgreSQL-compatible database
with synthetic accounts. Separate PostgreSQL connections and a two-account
browser walkthrough remain required before enabling this flow.

## Local reference room walkthrough

The gated `/drift` page adapts the VQULTIMATE full-screen room, not its room
directory: wave badge, tinted compact header, countdown, room menu, quiet
current state, message stream and bottom emoji composer. It uses EVOLVE's
palette and content direction. Users can choose a nickname or roll a
suggestion that has no connection to their profile. Old messages retain the
nickname used at send time. No participant count is fabricated.

Drift owns the standing room, session, nickname and its UI. The HTTP adapter
resolves the verified Identity actor, returns no room/account identifiers,
and calls Link for text persistence and delivery. The browser never queries
Drift or Link tables directly. The text pilot fetches the most recent 25
messages by polling only while the page is visible; it is not realtime.
`EVOLVE_DRIFT_ENABLED` and `VITE_EVOLVE_DRIFT_ENABLED` are off by default.
No hosted databases, environment flags or deployments changed.

Local Chromium drove two synthetic accounts against the actual HTTP routes
and disposable persistence: join from Cast, collision and retry, emoji
send/readback in both directions, rename, and leave. A guest saw the
sign-in path. The screen was checked at 390px in dark, 320px in Arabic (RTL
content with LTR header), and desktop in light mode. Send remained reachable
with a simulated shortened visual viewport. A real phone keyboard and a
native Telegram WebView were not tested.

Not parity or release-complete: Active Souls/presence and its drawer,
pinned announcements, replies/reactions, moderation/reporting, protected
photo and voice, private Drift/reveal, approved eligibility/disclosure,
and the separate Cast bottle lifecycle remain open. Keep the pilot off in
hosted environments until its release gates are met.

## Local-only shared Cast pool

Migration `0021_cast_pool.sql` establishes one Cast-owned pool, with no
community or source-room fields. The internal launch command validates at
most 240 characters, uses a server-clock 12-hour expiry, treats exact retries
as idempotent, and applies local creation pacing (six launches per hour).
The availability interface returns only an eligible count and the next
expiry: no bodies, member identifiers or private community metadata.
It excludes expired bottles, one's own bottles, suspended casters and
blocks in either direction. Expiry does not require a browser write.

Drift, chat and Worlds can eventually render the same reference-style
floating indicator from this count. There are no consumers, routes, pickup,
private conversations, reveal, rollout, or hosted migration in this packet.
Before enabling: couple claim, Link conversation and first message in one
transaction; verify competition and rollback on separate database connections.

## Local-only Cast pickup

VQULTIMATE's pickup behavior is the reference. Its claim, chat creation and
first message are separate writes. EVOLVE's adaptation puts all three in a
single database transaction. Cast owns the one-time claim and shared count.
Link owns the anonymous, three-hour conversation and stores the first text in
its existing message table. Direct threads and inbox queries remain unchanged.
Only the two active, unblocked participants can read the anonymous projection.

The internal pickup takes an explicit bottle ID. Replaying the same pickup as
the winning finder returns the same authorized chat and does not touch another
bottle. If an eventual UI offers a generic next-bottle action, persist a stable
attempt or selected ID across retries. Claim must not use an anonymous alias as
authority. No raw identity or source community is returned.

`npm run check`: 100 passing tests, API/web type checks and web build.
An isolated PostgreSQL 19.0 binary applied 23 ordered migrations. Two separate
connections competed for one bottle; the second was observed waiting on the
first through PostgreSQL's lock inspection, and only one chat and one first
message committed. A deliberately rejected first insert left the bottle
available for another account. A committed response replay recovered the
same chat and left the next bottle untouched. This was local, not hosted.

No HTTP endpoints, floating indicator, inbox integration, replies, reveal,
reports or deployment are enabled by these migrations. Do not apply to staging
until the complete user-facing flow and permission boundaries are verified.

## Local Cast launch and pickup screen

The authenticated `/cast` pilot keeps the reference's composer and floating
tabs. Its list returns opaque bottle IDs and expiration only, not the
message, author or community. Cast exposes the shared eligible count through
the same filter. Pickup returns the authorized first Link message; this
screen calls it a preview and does not simulate replies or an inbox.
A failed response can be retried against the same bottle. A five-second
visible-tab refresh is not realtime.

`EVOLVE_CAST_ENABLED` and `VITE_EVOLVE_CAST_ENABLED` both default off.
No staging behavior changed. In local Chromium with two synthetic identities
and real HTTP/database handling, the first person launched from a 390px
screen, the second saw and opened the bottle from desktop, and it disappeared
from the pool. Browser checks covered guest, character limit, own-bottle
exclusion, no body before pickup, dark/light and 320px Arabic layout. HTTP
tests cover request privacy and stable retry. Native phones/Telegram,
cross-surface floating indicator, Link inbox and replies, identity reveal,
moderation and hosted acceptance remain open.

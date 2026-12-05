# Link direct-message foundation

This packet delivers one canonical, gated Web/Telegram messaging entry point, using the same verified Identity resolver and Supabase database. Only the ordinary direct scope is implemented. Worlds, Contracts and Cast must later integrate with Link through service contracts, not create a second chat system.

## User path

1. An active member chooses to create a random, opaque Link reference. It is not an account ID, email or profile handle. The member shares it outside this app with an intended recipient. Revoking it ends new requests but does not remove existing conversations.
2. An authenticated sender submits the reference, without an introductory message. The pair has at most one request/thread. The named recipient alone may accept or decline. Decline is terminal for this pilot; the sender cannot retry to create a second request.
3. After consent, both participants can read and send text. The API stamps sender, time and message ID. A client-generated nonce only makes a retry idempotent: reusing it for different text fails. The pilot uses explicit refresh, not a live push subscription.
4. Either participant may block the other. Either direction hides the thread and denies subsequent reads and sends for both sides. Each member can undo only their own block through an opaque, private blocked-conversations list. If the other direction is still blocked, the thread stays unavailable.

## Boundaries

- `link` owns direct-thread and text-message persistence. The new `social.blocks` table is the canonical restriction authority for this pilot; other social scopes do not yet read it. No duplicate block table in later domains.
- Restricted SQL functions derive the actor from API-established transaction context; no browser or runtime role can select raw Link or block tables. Participant and current active account checks guard returns. The read projection contains opaque thread/message identifiers and membership-relative flags, never a peer account ID, email or private profile fields. No requests go to external people or services.
- Database pair locks serialize mutations with block/consent; unique pair and message nonce constraints protect durable retries. Each actor can open at most 10 pairs per day and send up to 30 messages per minute per thread. Server time and 25-row keyset pages bound results.
- Migration `0013_link_foundation.sql` creates new schemas and records, with no alteration or deletion of existing business data. Neither staging flag (`EVOLVE_LINK_ENABLED`, `VITE_EVOLVE_LINK_ENABLED`) was enabled, and the migration was not applied. Hosted acceptance needs real separate Supabase accounts, overlapping operations from separate Postgres connections, revocation checks and flagged deployment evidence.
- Open: names/avatars under explicit profile permission, realtime and unread/read delivery, durable notifications, media, spam moderation/report retention, and Worlds/Contract/Cast adapters. No production clearance or ongoing contact permission is claimed.

Local verification uses the actual Node API and PostgreSQL-compatible test persistence. Synthetic auth fixtures are separate from hosted Supabase authentication. Tests include opt-in/revoke, non-owner denial and consent, disabled feature, raw role denials, retry conflicts, reciprocal block/unblock, pagination and rate limits. Browser tests at 390px and desktop drive the reference/request/accept, two-way message/readback and refresh, outsider and signed-out denial, block, unblock and Arabic/Persian layout. Parallel requests in PGlite do not prove production multi-connection behavior.

## Internal room delivery foundation

Migration `0019_link_room_delivery.sql` adds an internal contract for room-scoped
text delivery. Both direct and room messages use `link.messages`; a database
constraint requires exactly one destination. Direct threads and their notification
queries are unchanged. Rooms are not direct threads and are not listed in the
direct inbox. This migration creates no room or delivery grant.

The feature that owns the room decides who may join and which temporary alias may
be used. It must provision and revoke a Link delivery grant through a trusted
server command; this packet deliberately ships no grant writer, route, or public
flags. Reads and sends require an active account and an unexpired grant. Reads
exclude blocked pairs, suspended authors, expired messages, and every other
room. The message projection returns the alias snapshot, not the account ID.
The server stamps delivery and three-hour expiry, limits sends, and checks
idempotent retries without broadcasting identity.

Local SQL/adapter tests cover existing direct message preservation, cross-room
and outsider denial, alias snapshots, block filtering, revoked and expired
grants, message expiry, rate limiting, pagination, and raw database permissions.
Room expiry here hides expired messages; physical retention and cleanup are a
separate gate. The Drift room, alias onboarding, roster, realtime, moderation,
media, and Cast are not enabled or delivered by this packet. Apply nothing on
hosted staging until the feature is wired and reviewable.

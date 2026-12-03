# Notifications: Link in-app foundation

The existing bell and inbox now have a durable, gated backend for direct Link events. A request notifies only the intended recipient. Acceptance notifies the requester. A new text message notifies only the other participant. Notifications contain a generic localized label, timestamp, read flag and a typed opaque Link destination. They contain no message previews, raw account IDs or contact references, source message IDs, profile data, custom URLs or attachments.

## Authority and delivery

- Migration `0014_notifications_foundation.sql` adds a recipient-scoped store and database triggers. Link's authoritative transaction records the in-app event or rolls back with it; the recipient/event/source key removes duplicate delivery. No earlier conversations are backfilled. Recording a notification does not send an email, push, chat or platform message.
- The list, unread count and mark-read operation use current Link authorization at read/write time. Mark-read is idempotent and only the recipient can perform it. The destination checks Link authorization again, so opening or forwarding a notification link gives no new access.
- Acceptance/decline dismisses the request notification. A block suppresses both sides' existing notices for that thread transactionally; unblocking does not resurrect them. Accepted conversations can create new notices after both sides allow access again.
- The bell refreshes when the app is visible, on navigation, and after mark-read. This is a bounded refresh, not a realtime subscription. List pagination is capped at 25. Link-specific message unread/read state is independent.
- The API and web flags are separately off by default and depend on Link. Applying the additive schema would start recording in-app Link events on new Link writes even while the notifications UI is off; staging has not applied the migration or enabled those features.
- Keep the 46-item plan authoritative. ORIGIN, Passport, Gateway, Worlds and Cast producers are separate future integrations. Before wider release, test production-scale unread queries, real Supabase sessions, concurrent read/block decisions, privacy, and rollout/retention policy.

## Local evidence

Local SQL/API tests covered atomic rollback, genuine Link request/accept/message production, deduplication, cursor paging, read receipt idempotency, outsider and raw-role denials, blocked/stale destination denial, and not reviving notices after unblock. Desktop and phone Chromium used the actual local HTTP handler and disposable PostgreSQL-compatible database with synthetic identity, not hosted accounts. It verified the bell, unread-to-read transition, generic text only, forwarded destination denial, a stale notification link after a block revoked access, and content-only Arabic/Persian RTL.

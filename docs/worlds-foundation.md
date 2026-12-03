# Worlds membership foundation

Worlds owns community identity plus membership requests, invitations, decisions and revocation. This isolated candidate does not create channels, messages, community posts, moderation reports, VoteUp or a second chat service. Link will own channel messages and delivery once a current-membership adapter and hosted acceptance exist. Pulse retains ownership of eligible discussion content.

## Pilot rules

- Signed-in active accounts can create private communities (default) or opt into the signed-in public directory. The public card contains only its name, entered description, visibility, and the viewer's relationship. No member totals, roster, emails, account references or activity.
- A private community never appears in the public directory. Its name, ID and description are not exposed in the applicant's own request view while pending, declined or revoked. The owner may create, rotate or revoke a random single-use code for one request within 24 hours. A code does not grant membership. The member may submit a short voluntary note, visible only to the owner in the review queue; notes are not identity verification.
- Only the owner can approve, decline or revoke access. The owner/member roles are server-derived. Membership transitions write a private audit record. The requester may re-read the same request through legitimate access; it cannot reopen a terminal decision. Owner transfer/delegated moderators, member leave/rejoin and community visibility edits are separate operations not implemented by this pilot.
- A block in either direction between owner and applicant/viewer suppresses community discovery/access or approval. Keep one canonical social block authority. Re-check current member, owner and state in reads and writes instead of deriving access from the browser.
- Gate API and web with `EVOLVE_WORLDS_ENABLED` and `VITE_EVOLVE_WORLDS_ENABLED`, both off by default. Migrations `0015` (storage) and `0016` (membership commands and projections) are additive, not applied on staging. Both depend on the canonical social block schema from Link migration `0013`; neither rewrites existing tables or policies in other domains.

## Local acceptance and open gates

SQL/API tests run on a disposable PostgreSQL-compatible database using the same runtime functions: public/private projections, request/approval/revocation, one-time and expired/revoked codes, blocked users, spoofed actor fields, no direct grants, and foreign or pending denial. Browser Chromium exercised the actual local HTTP handler and synthetic identities at phone and desktop widths: private creation, code redemption, owner approval, reload, outsider and guest denial, immediate revocation on fresh access, public directory, Arabic/Persian layout. There were no hosted migrations or staging feature activations.

Before hosted enablement, verify exact separately approved migrations and real staged accounts (owner, applicant, outsider), concurrent code redemption in independent connections, raw grants, role revocation and stale clients. Link channels and pulse community content must fail closed if the Worlds membership adapter or corresponding scope is unavailable. Drift is a separately scoped room and alias feature; Cast remains one-to-one bottles.

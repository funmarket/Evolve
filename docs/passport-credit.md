# Passport: closed-pitch credit design

**Live on EVOLVE staging with named account permissions.** Forge owns close state and reason. Lock owns evidence and release grants. Passport owns the professional presentation and its consent. An inbox acknowledgement is not a hiring deal, investment, funding approval, certificate, or public disclosure.

## Narrow first implementation
1. The Forge owner closes the pitch (copied, abandoned, unsuccessful, withdrawn). Closing has no Passport side effect. A creator can open Passport and choose a closed project. A closed-then-archived project retains the reason only inside Forge; it remains eligible for consent. An archived draft with no closure reason is not eligible.
2. The creator enters new, independently authored **role** and **contribution summary**. Do not copy the project's title, description, objectives, team, closure reason, fingerprints, file names or ORIGIN metadata into credit. Label the visible credit as creator-declared contribution, associated with a genuinely closed Forge project; it proves neither project success nor ownership.
3. Require a named signed-in recipient and an explicit viewer grant; leave discovery indexing and guest access off. Only the creator can approve a recipient and withdraw the credit. No account number, contact email, internal project identifier or proof source in the recipient projection.
4. Grant only the requested visibility; optional contact consent is distinct. A recipient with current contact consent can submit one bounded hiring inquiry for the credit in the app. No email blast, payment or direct message side effect. The owner can withdraw consent; stale reads and future inquiries are denied. Previously submitted exchanges remain visible only to their existing participants and must never reopen the original project.
5. For Journey 1, add a Gateway-owned permissioned funding inquiry tied to an active Lock grant. A verified named recipient isn't necessarily a verified company. Do not label them as such until Gateway organization eligibility exists. Only authenticated opted-in records can be discovered.

## Acceptance
- A closed project alone yields zero discoverable credit. A different account cannot create/edit a credit for it.
- Only a named active participant can view the explicit minimal projection; no guest or arbitrary signed-in access.
- Draft fingerprint, title and all other private material never cross into Passport or a hiring/funding inquiry response.
- Separate consent and withdrawal are verified by denying future reads or inquiries; decline/pregrant/revoke coverage for Lock remains.
- Closed and archived states, stale state, duplicate submission, and safe empty/loading/error states have integration evidence. None of the flows require a wallet.

## Implementation

Passport's private profile stores display name and headline. The owner must take a separate action to share a closed-project contribution with a named account. The approved snapshot contains only the display name (if configured), role and creator-entered summary. It contains no Forge content, project ID, close reason, contact address or Lock data. Only the owner can withdraw the credit. Hiring inquiries are optional, single-use, participant-only, and checked again against active consent at submission.

Gateway's named funding inquiry requires both a current Lock receipt grant and its separate funding opt-in. An offer or evidence receipt alone does not allow contact. Each opted-in grant can accept one inquiry; nonparticipants, revoked grants and guest sessions are denied. This is a permissioned inbox, not a financial offer or a company verification system. Browser content and inference are not involved. Apply migrations 0006 and 0007 before enabling Passport. Existing restricted staging sign-in remains unchanged.

## Verified staging evidence

Staging SHA `d76bf055b1d4c64583442b0ff279d7cb3a8d55f5` passed [CI](https://github.com/funmarket/Evolve/actions/runs/47031235011), 46 local tests, typecheck and build. The 390px Chromium run completed both visual journeys with test authentication and disposable PostgreSQL: local fingerprint through approved funding inquiry, and closed pitch through scoped credit, hiring inquiry, and withdrawal. Supabase migrations 0006/0007 applied and live readback showed forced row-level security and no guest/browser role read grants. The Vercel Passport route and Railway API served this exact revision. Two real Supabase staging accounts separately verified the hosted API paths: only an active opted-in Lock grant could send a funding inquiry, credit stayed invisible after closure until shared, only the intended recipient received the minimal projection, and hiring contact stopped after withdrawal. Neither journey published the source work. No company status, public signup, payments or settlement verified in this packet.

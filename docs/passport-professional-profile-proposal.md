# Proposal: professional Passport

**Planning only.** Keep profile setup separate from account signup. Use the compact photo-and-cover hierarchy from [X profile customization](https://help.x.com/en/managing-your-account/customize-your-profile) and the optional sections pattern from [LinkedIn](https://www.linkedin.com/help/linkedin/answer/a540837/adding-sections-to-your-profile?lang=en). Do not copy signup requirements, specific field limits, brand elements, or claims about ranking or funding outcomes.

## Current code

Passport has a display name, professional headline, private avatar and cover, scoped contribution credit and hiring inquiries. It has no viewer route, optional professional entries or credential-review workflow. The current Gigs route is a shell: no completed contract can be shown as EVOLVE history. Worlds has a gated membership foundation; moderators, public-vs-private conversation scopes, and discussions need independent acceptance.

## Recommended first professional slice

- Keep the editor separate from the visitor page. Show a compact cover and avatar, name and headline, then About, skills and selected work. Let the owner add, reorder, edit or withdraw optional sections: Experience, Education, Credentials, Projects/Portfolio, Languages and Availability. Show useful suggestions privately, not a public completeness score or a funding gate. Hide empty sections from visitors. No home address or contact details by default.
- Add data and UI incrementally: first About, skills and availability; then Experience and Education; then credentials and their disclosure. Save privately; publish a previewed selection only to signed-in EVOLVE members after explicit consent. Profile publication and hiring inquiries are separate permissions. Initially no crawler-accessible profiles or public files.
- Passport owns professional entries, display settings, and visibility. Identity owns the account, Organizations owns company membership and verification, and Global Media owns file handling. The visitor projection only returns the selected fields and media; no private drafts, ORIGIN records, named credit or confidential files are added automatically. A photo uploaded under owner-only rules is still private until selected. A replacement needs clear consent before its bytes become visible. Verify withdrawal, not-found behavior, and cache boundaries using different accounts.
- Distinguish three trust signals: **Self-reported** (degree or work declared by the owner), **Issuer verified** (only after checking independent evidence), and **Completed on EVOLVE** (read only from a completed GigSwap/Contracts record). A credential link or uploaded document is not verification. Start with issuer/title/date/link; keep raw documents out of visitor view. A later restricted document-review flow must define reviewers, consent, retention, and what evidence was accepted.
- Past jobs and off-platform gigs are optional self-reported items. In-app history must come from the canonical contract completion state, with explicit display consent and terms and counterparty identity withheld by default. No payouts, budgets, commitments, private messages or disputed work get published. This section remains disabled until actual completion and revocation rules exist.

## Worlds, separately

Allow an explicit opt-in **listed, approval-only World**: show a small teaser and rules; don’t expose member lists, discussions or activity to nonmembers. Support pinned welcome/rules, scoped moderator roles, private review/report queues, and consistent audit and appeal behavior before growth tooling. LinkedIn Community guidance is a reference for relevance and no spam, not evidence for a specific community size or posting frequency. Worlds owns membership and moderation scope; Link continues to own messages. Never require people to expose private credentials to request membership.

## Acceptance order

Private editor and existing avatar/cover regression; two-account visitor opt-in plus withdrawal and negative permissions; credential evidence semantics; completed GigSwap projection once a real contract flow exists. Use real staging and disposable accounts, test Arabic/Persian content-only RTL and phone widths. No public signup, external data uploads, or new financial capabilities are in this proposal.

## First implementation checkpoint

The foundation branch adds an owner-only Professional Details editor for About, skills, portfolio links and availability, with a preview of saved values. Staging needs migration `0018_passport_professional_details`, the private details server flag, and hosted two-account acceptance. The saved details do not enter Passport credit payloads, Discovery, a visitor route, ORIGIN, or hiring invitations. Portfolio links are validated and displayed as text, not automatically fetched by the server. The account drawer reads the signed-in owner's saved Passport display name instead of showing a fixed Guest identity; guest copy remains a legitimate signed-out state. No existing profile is backfilled.

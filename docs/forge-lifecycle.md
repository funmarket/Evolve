# Forge private lifecycle

Forge remains the sole owner of projects. Requests use the existing verified Supabase identity bridge and a transaction-local canonical account ID. Private history is not ORIGIN evidence and never appears in app discovery or Passport. Close reasons are private creator-selected labels, not determinations of copying or ownership.

| Operation | Behavior |
|---|---|
| Create/list/get/edit | Existing private project routes. Title/summary plus up to eight objectives (label/completion) and six team placeholders (name/role). A placeholder is not an invitation, membership or grant. Existing clients may omit the new arrays when editing, which preserves them. |
| `POST /api/v1/projects/:id/lifecycle` | `{action:"close",reason:"copied"|"abandoned"|"unsuccessful"|"withdrawn",expectedRevision}` or `{action:"archive",expectedRevision}`. Close only from draft; archive from draft or closed; archive is terminal and retains any prior close reason. No content edits after closure. |
| `GET /api/v1/projects/:id/versions?before=N` | Owner-only immutable snapshots, newest first, 30 at a time, using the returned `nextBefore`. Migration records the actual last revision of each existing draft and does not fabricate earlier versions. Failed edits and transitions do not write a version. |

All mutations compare the expected revision; version capture and project mutation commit together. The runtime role can select its own version rows and cannot directly write them. The snapshot trigger has no callable public grant and a fixed empty search path. Unknown and out-of-scope IDs use the same 404 response; unauthenticated access gets 401. Responses are not cacheable.

Apply `0003_forge_lifecycle.sql` to the dedicated development database before deploying the new Railway revision, and verify Railway health and owner/cross-account API behavior before promoting the Vercel bundle. Old clients can still create and edit drafts during migration. Roll back application deployments if verification fails; leave the additive schema and history intact. Do not roll back by deleting history, particularly after any lifecycle transition.

Local evidence: 33 tests, typecheck and build. Chromium at 390 px against the test auth and real disposable PGlite/API passed create with objectives/team, reload, close, archive, version history, read-only UI and second-account denial. Hosted migration and exact deployed commit are separate evidence.

## Verified staging rollout

- Feature revision: `2bc78e7214ef30727eb590cd2771130ccdea5d0c`; [CI](https://github.com/funmarket/Evolve/actions/runs/47027935582) passed.
- Supabase applied `evolve_0003_forge_lifecycle`. Live inspection confirmed forced RLS, an enabled snapshot trigger, reader-only runtime grants on history and no browser role read grant.
- Railway and Vercel are on the feature revision. A live HTTP smoke test using two disposable real Supabase accounts verified owner creation/readback, close, rejection of edits after closure, archive, preserved history, private/no-store responses and foreign/guest denials. A separate 390px Chromium run exercised visible controls against the local fixture; the public staging bundle and draft deep link were verified after release.
- Forge does not publish, grant access, record an actual member, issue ORIGIN evidence, or create Passport credit.

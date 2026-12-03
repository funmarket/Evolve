# Lock: ORIGIN registration and disclosure contract

ORIGIN is a private receipt that EVOLVE registered a fingerprint at its own recorded UTC time. It does not prove legal ownership, lack of copying, invention priority or independent timestamp attestation. This first slice supports local exact-byte SHA-256 calculation and explicit manual SHA-256; neither uploads bytes or claims the server examined the source file. Forge draft saves never call Lock.

## Registration and versions
- Lock consumes Forge’s owner-checked project read contract and pins the receipt to the current Forge revision. Lock owns evidence records and their monotonic versions. The owner explicitly selects Register; each successful action appends an immutable Lock version.
- Accept only a 32-byte SHA-256 fingerprint. Generate a random 32-byte salt server-side per record. Keep the raw fingerprint, salt, project ID, Forge revision and account ID in the authorization boundary; never include them in the downloadable verification receipt.
- An Ed25519 signature covers an exact, versioned serialization of the opaque certificate ID, evidence version, UTC database timestamp, mode, salt-blinded commitment and trusted signing-key ID. Untrusted files must not supply their own trust anchor. Store the signed receipt atomically with the evidence row. Rotation requires preserving old verification keys; do not silently rotate or use a generated-on-boot key.
- Downloaded receipt verifies signature and the stated claim, not a digital copy of the work. The owner may later choose whether to disclose an opening through a separate authorized action; no automatic or public fingerprint disclosure.

## Disclosure follows registration
- Scope grants to a named verified account and receipt version. Do not create anonymous bearer grants or discovery listings by default. Model request, grant, decline and revoke as a distinct Lock lifecycle with append-only events. Verification returns only the permitted receipt fields after checking current grant state, never the opening or original. Test denial before grant and on every fetch after revoke. Copies previously downloaded cannot be recalled.
- A permissioned inquiry references the authorized teaser or grant, not the hidden project. Passport does not inherit ORIGIN access merely because the owner adds credit.
- No real-money or public-auth changes in this pass. Keep registration, grants and Passport explicit and independently revocable where applicable.

## Local candidate

Private registration, receipt download, recipient account reference, offer/request/grant/decline/revoke and the owner-only event log are wired in the local candidate. Verification serves the signed projection only to its currently eligible recipient. Offers do not expose evidence and are not discovery. A project owner can send a verification offer by entering a recipient-provided account reference; there is no public account search or evidence listing. An old download may still verify offline after access is revoked, which is why it contains no confidential original or raw fingerprint.

Apply 0004 then 0005 before enabling the signing key. Configure a stable server-only staging Ed25519 key and preserve public keys across rotation. The branch, deployed commit, staged migrations and authenticated smoke test need separate verification. A funding/company inquiry is a separate permissioned flow and not implied by sharing a receipt.

## Hosted evidence

Staging feature SHA `af682456c8752c3a0abb7b76b50cffe80b66e9a0` passed [CI](https://github.com/funmarket/Evolve/actions/runs/47029764831). Applied 0004 and 0005 to the dedicated Supabase project. Railway and Vercel ran this exact revision. In Chromium at 390px with disposable test auth and PostgreSQL, a local file produced the exact expected fingerprint without upload, no automatic issuance occurred, the signed file downloaded, and named grant verification became unavailable on revoke. A live two-account API check independently verified the Ed25519 signature with OpenSSL, empty evidence after draft save, named grants, owner-only logs, no forbidden metadata or raw digest in the signed projection, and verification denial before approval and after revocation. Permissioned funding inquiry remains separate.

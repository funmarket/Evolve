# Passport profile media: private cover checkpoint

This slice extends the verified private avatar ownership boundary to an independent, owner-only Passport cover. The same Global Media storage adapter, bounded decoding, derivative pipeline, atomic reference update and lease-based cleanup serve both slots. The browser never receives a storage key or a directly reusable R2 URL. Existing avatar uploads stay private and unchanged. This does not add a visitor profile, company media, Orbit/Vibe, or guest image delivery.

## User path and ownership

- Signed-in account with a saved Passport: upload, view, replace or remove its own cover. Images are JPEG, PNG or WebP, at most 3 MiB. A wide 3:1 photo works best; a centered crop produces the cover derivatives and removes image metadata.
- Passport owns the cover reference and authorization. Global Media owns the bytes. The cover reference is constrained to this owner and namespace. One slot cannot detach or retire the other slot.
- Failed replacement does not discard the previous cover. Cleanup only handles retired or abandoned assets, with separate namespace claims. Direct reads remain authenticated and private/no-store.

## Release gates

The cover is off unless verified private R2 media and `EVOLVE_PASSPORT_COVER_ENABLED=true` are both present. Migration 0017 widens the media namespace constraint, adds an optional Passport reference and updates cleanup; it does not delete or publish existing rows. Verify the ordered staging migration chain, real R2 upload/replace/removal and two separate hosted accounts before enabling staging. PGlite and test object storage are not real provider evidence.

Visitor sharing is a separate consent flow. An existing avatar or cover must not appear to someone else until the owner explicitly publishes that selection. Keep the initial visitor audience signed-in only, require permission on both the metadata and every fresh byte read, and verify stale reads after withdrawal or replacement. Do not disclose Forge drafts, ORIGIN evidence, named credits, or contact permissions via the visitor view. Company image slots must use Organizations authorization and the same Global Media boundary.

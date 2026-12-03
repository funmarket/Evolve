# Independent organization verification

An owner can submit a public registry record: jurisdiction, official legal name, registration number and an HTTPS reference. A submission never verifies the company and does not publish its profile, projects or evidence. No confidential documents are uploaded, applicant-provided links are not fetched by EVOLVE, and no AI makes or assists these decisions in this slice.

## Dual, independent review
A separately enrolled reviewer must validate **both**:
1. The registered entity: independently find the trusted official registry and match the legal name, jurisdiction and registry identifier. Record that check in the decision reason.
2. The applicant's authority to represent that entity: corroborate with an independently identified official company contact or an independently matched company domain and confirmed authorized access/control. A submitted URL, public registration number, or shared name alone never qualifies. Record the method and a short internal reference, with no passwords, personal documents, or membership list. Keep actual correspondence/evidence in existing approved administrative storage, not in the badge or Discovery.

A reviewer cannot approve a company they own or represent, even if they hold a reviewer seat. The reviewer seat is provisioned only by controlled operations, not the Organizations UI. Admission decisions are applied transactionally and audited. A canonical jurisdiction-plus-registration identifier cannot be approved for two internal organizations simultaneously, even with different case and separators. Approved names are protected until an independent reviewer revokes the decision. This workflow does not grant permission for EVOLVE to contact any third party on its own.

## Migration and staging boundary
Migration 0010 replaces one known company check constraint and one owner-update policy, and adds three tables, bounded privileges, triggers, functions and indexes. It contains no table/column drop, row deletion, or data truncation. Existing profiles and business data remain. The app role cannot set verification directly, grant reviewer seats, or write audit events. Earlier registry-only candidate 50b8517 and its migration prompt were superseded before applying to staging.

Hosted verification may use only disposable synthetic records and a temporary independent reviewer, with no external registry contact or actual company certification. Real companies still require the approved reviewer and genuine official evidence before participation in creator disclosures.

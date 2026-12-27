# Business Development · staging

## Boundary and ownership before writes

Base 148e69de898c529e4f819fea757899dff6bfe81b, TerranodeCanada/Terranode-website, codex/staging-drive-workspace. Render is manually pinned to a revision. The private staging web process uses the Ohio staging PostgreSQL 18 service and the existing leased Drive filing loop. Never deploy this branch to a public site. The database is private. No network allowlist change is needed.

| Fields | Authority | Write rule |
| --- | --- | --- |
| Organization, related people and roles, partner, stable record ID, link to inquiry | Staging database | Explicit selection. Ambiguous matches stay separate. |
| A, D and AB Gmail links, F contact, G channel, H recommendation, I–T research, U–W follow-up, X–AA milestones | Outreach research team | Live source is read-only. Only the isolated practice tracker exchanges changes. Keep the hidden historical tab out. |
| Draft, recipient list, subject, text, signature, actual C attachment, send and thread events | Gmail | The operational grant is send-only. Never borrow it for this feature. Sample drafts and events stay in the rehearsal. Approval is specific to one version. No dispatch path. |
| File identity, bytes, revision, access, folder | Drive | Only app-created private staging files under verified roots. Use the active generated workbook and existing template-copy service. |
| Status, holds, suppression, follow-up, approval identity, history | Private CRM | No proof of approval or delivery from an edited cell. Stop on conflicting edits, missing IDs and unexpected links. |
| Opportunity, referral, site, owner, scope, amount, timeline, next step | Private CRM | Separate confirmation per decision. Only selected name, address and client are copied into a new job. |
| Inquiry, client, project, billing, portal access and project files | Existing Hub | Reuse website_requests, contacts, projects, grants and drive_masters. Never invite or change grants during conversion. |

The Operations Hub workbook has a unified contact ID and source key, a company-to-project index, a register with folder links, form response tabs feeding inquiries and client contact, configuration tabs for forms and website bindings and an activity log. Treat them as references, not a second writer. The deployed inquiry route uses PostgreSQL. The original ten-tab v1 workbook is a reference. The current provisioning path generates the working Master Sheet from master-workbook and the move-enabled copy in staging Operations System. Project-local Master Sheet folders belong to their own project IDs.

## Deployment gate

Keep the live tracker and mailbox read-only. Stage with fictional identities and unshared files. Review every real match before a separate rollout. No bulk mailing, invitation, sharing or production migration is part of this change. The existing staging app has independent mail features that can send real email. They must never be invoked from this module.

## Review and rehearsal

1. In Operating Hub, open Business Development and choose Start practice once. Select Outreach. Use J and K or Next to move between messages. Verify a fictional address and record the basis. Check the PDF, add a reason for an audience override in Edit draft and approve only the reviewed version. The approval never sends. Edit again to invalidate it. Contact holds, bounces and opt-outs stop reminders. The interval is in Follow-ups.
2. In Relationships, open Cedar Line Studio and choose Record referral. Confirm the separate buyer, site, scope, discovery, next step and budget. The client decision and award are independent. Link a client by ID or confirm a new one. Confirm the award, then select the matching existing project or Create project. Reopening the same opportunity is safe. Look for links to its folder and Master Sheet.
3. In Drive, open the staging Operations System practice tracker. The first column opens the authenticated relationship. Hub updates contains client, opportunity, project, folder and Sheet links. A link never mutates state. Edit follow-up dates as YYYY-MM-DD and notes in V/W. A typed Hold in B stops outreach. Missing rows are not deletions. To reconcile a conflict, compare the manual value to the Hub updates log, retain the intended value and restore the lookup formula from that cell's version history when clearing an override. Formulas and independent edits are never replaced by the worker.
4. Website inquiries can open the same workflow. Confirm linking to their existing client. The tracker contains only the five practice rows. No other profile, inquiry, real draft or internal project cost is copied into the practice tracker. Only the verified owner can access these routes. Client, vendor and unprovisioned staff identities have no access. Do not treat aliases as staff accounts.

## Audit and release gate

December 26, Toronto time. The read-only tracker check found 132 rows and 45 native contact chips. 125 distinct draft IDs matched the linked threads, recipient addresses, subjects and PDF filenames. 122 await review, 3 are held and 7 have no draft. 70 full decks and 55 single-page documents. Three attachment choices need human review. No approvals or sends shown. The visible legacy unified directory had no matching email or company names. This is not a production account match. A live import is disabled. No production IDs or live draft bodies are in this repository. The private Resources tab can resolve only approved IDs using fingerprints checked on the server. File revisions and SHA-256 are point-in-time checks, not a live revalidation.

The separate practice mail model has no Gmail client. Real draft editing, new mail events and live tracking require a separate Workspace authorization and security review. Do not reuse the send-only grant. Keep all production clients and production Drive destinations out of a rehearsal. Before any live rollout, verify a current backup and restoration in isolation, approve matching and suppression outcomes, verify account-level permissions, limit Google scopes and validate revocations. Check current [CRTC guidance](https://crtc.gc.ca/eng/com500/faq500.htm) and [privacy principles](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/) for the proposed use. Never infer consent from a public address, a stage or a draft.

## Installation and rollback

No new secrets. Use the existing staging APP_ORIGIN, OPERATIONS_MODE, DATABASE_URL and Google owner and Drive configuration. The server requires the exact staging origin and admin-staging mode, or an isolated loopback fixture. The standard npm run migrate:operations command applies 015.sql twice safely. There is no new background worker. Run npm run check:operations and the model tests. Confirm the pinned staging revision and /health before testing an owner session. To roll back, redeploy the base SHA on the private service. The additive tables and private file can remain for recovery. No rollback deletes projects, accounts, files or migrations. Do not deploy this change to production without an approved release plan.

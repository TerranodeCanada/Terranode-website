# Website enquiries and production cutover

The public site and operations app are in the same GitHub repository. Public pages deploy from main. The production and staging portals deploy separately from codex/master-project-template-ui. Verify the exact commit on staging before releasing it to the production service.

## Current release

- The shared contact section has Request a call, Email Terranode and Instagram. Explore projects is a separate link underneath. Header, footer, service and project calls to action use the same call request page while retaining project and service context.
- Public enquiry, trade and change links use the native production portal. Legacy website addresses redirect to the corresponding flow; the old Google Forms and their responses remain available as a fallback and require transition monitoring.
- The new native enquiry page is [Request a call](https://portal.terranode.ca/connect) in production. Use /connect?type=vendor for a trade introduction, /connect?type=change for a change request, and /connect?inbox=1 to return to an enquiry profile.
- Hosted staging accepts only info@terranode.ca. Automated and browser rehearsals use a disposable local database and simulated mail. No fictional records need to be removed from hosted staging.

## Native workflow

1. Submit a short form, then verify the email with a single-use code. A returning visitor with a current verified session can send another request immediately. A verified visitor can reuse contact details from previous submissions. Project details and consent stay specific to the new request.
2. Create or reuse the client or vendor profile by verified email. Preserve existing profile details. No project, quote, invoice, Drive or portal access is granted by submitting a form.
3. File client enquiries and vendor introductions in Forms for review. Changes remain drafts until administration confirms the project. The original submission and conversation remain linked to the profile.
4. Notify info@terranode.ca after a request or new visitor message commits. The authoritative record is in PostgreSQL even if notification fails. Administration uses Forms → Website inbox to review, reply in the profile, optionally send an email notification, or open a normal email reply.
5. A verified enquiry profile displays only that email's submitted information and explicitly published replies. Invited project members can open My enquiries from their existing portal session. Suspension or revocation closes enquiry access as well.

Email replies to info@terranode.ca remain in Gmail. This integration does not read or automatically import Gmail conversations. Copy an appropriate reply into the website conversation when it should also appear there. Send-only Gmail permission is sufficient.

## Production controls

render.production.yaml provisions a new paid web service and a separate PostgreSQL 18 database in Ohio. Database access is private, storage is 1 GB, automatic storage increases and automatic deployments are off. It does not adopt existing services, alter public DNS, copy staging data or modify current sites.

The provisioned production service starts in production-setup mode and intentionally serves only a locked page and health check. It ignores authentication credentials and refuses the staging database. Render's health probe can use either the assigned onrender.com host or portal.terranode.ca; alternate hosts cannot access application routes.

The prepared admin-production mode requires the specific production Render service, the production database and `APP_ORIGIN=https://portal.terranode.ca`. It defaults to `PRODUCTION_INTAKE=owner`, accepting enquiries only from info@terranode.ca while setup is checked. `PRODUCTION_INTAKE=open` is the separate switch for real clients and vendors. `PRODUCTION_PORTALS=off` can close portal and enquiry routes without changing staging. Missing owner authentication leaves administration locked. Production Drive filing requires a separate owner approval and its own app-created roots; it cannot use the staging folders.

## Cutover and rollback checklist

Keep these steps for a future cutover or recovery rehearsal. The public forms already use the production service. The production restore drill remains outstanding.

- Deploy and verify the health-host update while production is locked. Add portal.terranode.ca to this service and configure its DNS without changing the public marketing site. Verify the certificate and health check before activating production mode.
- Establish production owner Google Workspace sign-in and MFA, dedicated sender authorization and application secrets. Do not copy sessions, passkeys, renewal grants or test profiles from staging.
- Configure owner Google sign-in and the separate Gmail sender with production credentials and a new encryption key. Enroll the owner passkey on the final domain. Deploy in controlled mode. Never copy staging sessions, passkeys, refresh grants or test profiles. Reconcile existing profiles from the approved source records before adding project assignments. Production Drive filing stays paused until its separate approval and independent roots are ready.
- Run a controlled enquiry through verified profile creation, owner notification, both reply paths and project conversion. Verify backup/restore against the production configuration on a separate copy.
- Each controlled production form pre-fills info@terranode.ca and a unique rehearsal name; the vendor business name uses the same marker. While intake is in owner-only mode, its Website inbox detail offers **Remove rehearsal**. Remove each rehearsal before creating the next. The action removes that request and its messages and removes its newly created profile only when no other work references it. It preserves existing profiles and the security audit, and refuses linked or reviewed work. The control is unavailable after intake opens.
- Switch start.html, trade-partner.html, change-request.html and team.html together. Retain legacy addresses as redirects, preserve project/service context, and provide a single native enquiry/profile destination. Never put verification codes, emails or private profile IDs in public URLs or analytics.
- After cutover, check Google Forms for late responses and reconcile them once, by source submission ID. Do not leave two active intake systems or delete old records without reconciliation.

Rollback restores the previous public links while retaining submitted production records. An email delivery problem must not discard an enquiry or automatically resend a possibly delivered message.

## Verification

The integration tests cover profile reuse, email delivery after commit, code expiry and attempt limits, unchanged existing profiles, idempotent submissions and replies, isolation between visitors, owner-only inbox access, same-origin writes, suspension and logout, vendor intake and untrusted change references. All email and Google API calls are mocked.

Client and vendor project access, quote acceptance, billing, scheduling and filing continue through their existing authorization checks. The fictional browser rehearsal is memory-only and is destroyed when its preview server stops.

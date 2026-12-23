# Website enquiries and production cutover

The public site and operations app are in the same GitHub repository. Public pages deploy from main. The Operating Hub remains in private staging on codex/master-project-template-ui.

## Current release

- The shared contact section has Request a call, Email Terranode and Instagram. Explore projects is a separate link underneath. Header, footer, service and project calls to action use the same call request page while retaining project and service context.
- Public enquiry, trade and change forms still use their existing Google Forms destinations. Team login still uses the existing Workspace app. These routes must stay functional until production is configured and checked.
- The new native enquiry page is /connect on private staging. Use /connect?type=vendor for a trade introduction, /connect?type=change for a change request, and /connect?inbox=1 to return to an enquiry profile.
- Hosted staging accepts only info@terranode.ca. Automated and browser rehearsals use a disposable local database and simulated mail. No fictional records need to be removed from hosted staging.

## Native workflow

1. Submit a short form, then verify the email with a single-use code. A returning visitor with a current verified session can send another request immediately. Names and email are prefilled from their previous submitted details.
2. Create or reuse the client or vendor profile by verified email. Preserve existing profile details. No project, quote, invoice, Drive or portal access is granted by submitting a form.
3. File client enquiries and vendor introductions in Forms for review. Changes remain drafts until administration confirms the project. The original submission and conversation remain linked to the profile.
4. Notify info@terranode.ca after the request commits. The authoritative record is in PostgreSQL even if notification fails. Administration uses Forms → Website inbox to review, reply in the profile, optionally send an email notification, or open a normal email reply.
5. A verified enquiry profile displays only that email's submitted information and explicitly published replies. Invited project members can open My enquiries from their existing portal session. Suspension or revocation closes enquiry access as well.

Email replies to info@terranode.ca remain in Gmail. This integration does not read or automatically import Gmail conversations. Copy an appropriate reply into the website conversation when it should also appear there. Send-only Gmail permission is sufficient.

## Production plan

render.production.yaml provisions a new paid web service and a separate PostgreSQL 18 database in Ohio. Database access is private, storage is 1 GB, automatic storage increases and automatic deployments are off. It does not adopt existing services, alter public DNS, copy staging data or modify current sites.

The production-setup mode intentionally serves only a locked page and health check. It ignores authentication credentials until a reviewed activation release is prepared. It refuses the staging database. Creating these resources requires approval of Render's planned sync and adds recurring hosting cost.

Before directing public forms there:

- Configure the production domain, proposed portal.terranode.ca, with HTTPS. Keep the public marketing site in its current static service.
- Establish production owner Google Workspace sign-in and MFA, dedicated sender authorization and application secrets. Do not copy sessions, passkeys, renewal grants or test profiles from staging.
- Complete the production activation configuration, canonical-host validation and production branding in the portal and email templates. Set production Drive roots independently of staging. Reconcile existing profiles from the approved source records before adding project assignments.
- Run a controlled enquiry through verified profile creation, owner notification, both reply paths and project conversion. Verify backup/restore against the production configuration on a separate copy.
- Switch start.html, trade-partner.html, change-request.html and team.html together. Retain legacy addresses as redirects, preserve project/service context, and provide a single native enquiry/profile destination. Never put verification codes, emails or private profile IDs in public URLs or analytics.
- After cutover, check Google Forms for late responses and reconcile them once, by source submission ID. Do not leave two active intake systems or delete old records without reconciliation.

Rollback restores the previous public links while retaining submitted production records. An email delivery problem must not discard an enquiry or automatically resend a possibly delivered message.

## Verification

The integration tests cover profile reuse, email delivery after commit, code expiry and attempt limits, unchanged existing profiles, idempotent submissions and replies, isolation between visitors, owner-only inbox access, same-origin writes, suspension and logout, vendor intake and untrusted change references. All email and Google API calls are mocked.

Client and vendor project access, quote acceptance, billing, scheduling and filing continue through their existing authorization checks. The fictional browser rehearsal is memory-only and is destroyed when its preview server stops.

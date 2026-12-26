# Terranode operations staging

This service runs separately from the public site, the standalone design previews and the live Google Workspace scripts. It is for fictional records and non-binding financial tests. Only the Google owner on Render can initiate invitation, quote and test emails. Active recipients can request a viewing code for their own quote while the sender is connected. Local previews never send email.

[Private launch checklist](LAUNCH.md) · [Open the staging Hub](https://terranode-admin-staging-rgsi.onrender.com/admin#operating-hub)

**Projects** is the owner's home screen. On an empty workspace, enter the name, location and client directly on the page. **Project settings** contains the generated ID, phase, cover, pricing and Drive options. Selecting an existing profile preserves its address and permissions. Adding an email to a new profile does not send an invitation.

Search by project, client, vendor, quote or invoice number. Select a project for its next action. Overdue tasks open on the corresponding schedule row. The Hub remembers the last project section in the current browser tab. Alerts take priority over the resume shortcut. The overview opens the saved pending or accepted quote with HST included. **Private administration** remains available from the main tabs.

## Client invoice details

In **Invoices → Billing details**, the owner can update the legal payee, GST/HST number, optional billing address and verified payment instructions for future invoices across all projects. The starting payee is **Life Build Canada Inc.**, with **775748213** from the original workbook. Payment instructions, address and the unconfirmed RT suffix remain blank at the owner's request.

Saving requires a current owner sign-in and records an activity event. Each new invoice stores the reviewed billing details. Later settings changes cannot rewrite issued invoices. The client portal, print view and private Drive copy use that same saved record. Earlier invoices without billing details keep their original content.

The additive `009.sql` migration stores shared settings in `invoice_settings`. Include this table in backups. Migration preserves any existing settings. These changes do not alter the vendor's bill-to entity or client tax and payment calculations.

## Try it on one computer

Use Node 22 or newer. From the repository root run `npm ci`, then `npm run stage:operations`. Open the [local Operating Hub](http://127.0.0.1:4475/admin) and choose **Open test workspace**. Anyone with access to this computer can use the test owner. Use fictional names and addresses ending in `@example.com`.

1. Open **Cedar House**. Choose **Quotes → Review & save → Save revision**. The example estimate has CAD 7,800.00 in costs, 10% markup and 13% HST. Its subtotal is 8,580.00 and its total is 9,695.40. Change the rates in Estimate and save another revision to see the previous one close.
2. In **Operating Hub**, choose the project’s **Access** button or **Private administration**. Choose Jamie Parker and **Invite**. Select **Issued quotes** and optionally **Allow accepting and declining quotes**. Invoice visibility is separate. Create the invitation and copy the one-time link. **New link** replaces it.
3. Open the link in another tab on this computer. Enter `jamie@example.com` to test the client experience. Open the quote and confirm a decision. The project URL remains usable after sign-in while access is valid. Use **Remember me** only on a personal device.
4. Repeat for Sam Foster at `sam@example.com` and Alex Hayes at `alex@example.com` in separate browser profiles. Each vendor sees a different task. One browser profile has one portal session and a separate owner session. Signing out of one leaves the other open.
5. Return to the Hub. Check the decision and access history. Remove one vendor’s project or suspend that person. Reopen the bookmark as that vendor. The other vendor and client retain access.
6. For a blank template, choose **New project** and create or select a client. Use **Assign vendor** to set the scope and visible tasks. Add a contact email in administration before inviting them. Archiving ends project grants. Reopening requires new grants.

The local service binds to loopback. Its untracked PGlite database lives under `project-template/backend/.local/postgres`. Stop the server before copying or moving the directory. To try a fresh workspace, move the directory aside first. Never load company records here or expose this process over a tunnel.

## Who owns each record

| Record | Owner and boundary |
| --- | --- |
| Projects, contacts, assignments, costs, schedule, six Hub forms and portfolios | The owner edits staging records. Existing form responses and Sheets remain separate. |
| Identity and access | Google Workspace verifies the enrolled account for Team sign-in. The owner verifies invited recipients separately. PostgreSQL binds each account to issuer, subject, email and role. An assignment and an unexpired grant are both required. Changing the contact email removes previous access. |
| Client | Shared updates, project schedule and progress. Issued quotes, decisions and invoices each require permission. |
| Vendor | Only their work scope, instructions and assigned tasks. Their submitted invoices and payments require permission. |
| Quotes | The server recalculates the review with the template model, stores the snapshot and tracks decisions separately. Each project can have one accepted quote. |
| Invoices and payments | Owner inputs live with the project or vendor assignment. The service checks new bills against the signed quote or vendor submission and checks payment history before saving. No payment is processed. |
| Drive | The owner can connect staging to private project folders in TN - PEOPLE. Portal APIs exclude Drive links and IDs. Existing originals, Photos and public stories are separate. |

Visible admin screens follow client decisions automatically. An accepted quote unlocks billing. When a field or dialog is open, finish the edit to see the updated screen. The owner check pauses in hidden tabs and never extends the idle session. If a decision races an autosave, the Hub can retry once when every intervening change was a quote decision. Competing editor changes still require review. Preserve unsaved work before reloading.

Vendor invoices are addressed to Life Build Canada. Terranode remains the portal brand. Client invoices address the project client. Vendor amounts include tax as submitted and do not use the client quote's tax rate or markup.

## Quotes and billing in staging

1. In **Quotes → Payment schedule & detail**, set up to five payments totalling 100%. The defaults are 20%, 25%, 25%, 25% and 5%. The last active payment takes the remaining cents. Choose **Show scope and totals only** to withhold quantities and line and category prices. Issued copies retain their own terms.
2. Use **Review & save**. If Base and Extended differ, review the alternate scope and optionally publish both at once. A replacement closes the previous revision of that option. Saving sends no email.
3. **Share & activity** lists active clients with quote access on this project. Copy a private link or connect Gmail and choose **Email link**. A new link replaces the previous one for that client and revision. Disabling a link leaves normal portal permissions intact. Suspending or removing access ends those links. After restoration, create a new link.
4. Signed-in recipients see their proposal directly. Others can use a passkey or request a six-digit email code while staging has Gmail authorization, including when the owner is signed out. Codes are single-use for ten minutes with five attempts. The viewing session lasts fifteen minutes and shows only the still-open options included in the link. A passkey session and decision permission are required for approval. Link expiry follows the quote and project access dates. Repeat opens count subsequent verified reviews by the same account per revision. No email tracking pixels are used.
5. Confirming acceptance locks one option. **Invoices → Bill for** suggests the next outstanding milestone before HST. Prior manual and selected-work invoices count against the schedule in order. Use **Select accepted items** for unbilled work at the issued prices. Older quotes without saved allocations offer whole priced categories. The final balance accounts for all prior invoices, approved additions and credits. Each invoice applies the accepted HST rate.
6. In **Forms**, approve a project change against the accepted quote with its own approval reference. Enter a negative amount for a credit. Positive changes can be billed separately. Changes made before acceptance stay in the estimate. Earlier approvals without a signed quote reference are excluded from automatic billing. Check these against the signed record before migration.
7. The client can print an accepted proposal or save it as PDF. Automatic Drive filing keeps private text copies of the issued scope, schedule, changes, invoices and payments. The database remains the authoritative decision record.

## Private staging on Render

Use [the staging Blueprint](render.staging.yaml) from the draft branch as a new project, with automatic sync off. It creates a protected staging environment in Ohio, a Node web service and a dedicated 1 GB PostgreSQL 18 database. It does not manage the public sites, domains or DNS. Both the Blueprint and service need manual updates. Before deploying a revision, check its commit and confirm the plan only touches staging.

Render supplies the HTTPS origin and the database URL. The web address is internet reachable. The database has an empty external IP allow list. Staging accepts only the dedicated internal database name and host format. The driver requires TLS on this connection using [Render’s self-signed internal certificate](https://render.com/docs/postgresql-creating-connecting#internal-connections), which encrypts traffic without verifying the server certificate. The build runs synthetic tests, then the pre-deploy command creates the schema without importing test data. The local identity chooser cannot run on Render.

### Google Workspace and first-time owner enrollment

The owner sign-in client belongs to the internal **Terranode Admin Staging** project. Its single authorized JavaScript origin is this staging service’s exact Render HTTPS origin. The popup returns an identity token. This sign-in flow needs no secret, redirect URI, Drive grant or refresh token. The separate filing client is described below. The app checks the signed identity, audience, time, nonce, hosted domain and verified primary address. Forwarding aliases have no separate access. It pins Google’s stable account ID with the first verified passkey.

The settings below are service environment variables in Render. Preserve the database binding and Blueprint settings. Keep the Google account ID, passkey details, tokens and pairing cookie out of code and logs. Do not mix this mode with the broker settings below.

1. Set `GOOGLE_OWNER_CLIENT_ID` to the web client ID and deploy. With no identity settings the service shows a locked page. With only the Google client ID it can verify Google, but no first enrollment is approved. `/health` confirms the database connection and workspace row only.
2. In the owner’s trusted Chrome profile open `/login/setup` on the exact staging origin. Choose **Prepare this browser** once. The server keeps the fingerprint for one hour. Its matching random cookie stays in that browser. Approve only a fingerprint obtained directly from that device and page. Never accept one from a message or support ticket.
3. Set `OWNER_ENROLLMENT` to that public fingerprint on the same Render service and deploy. The pairing window runs from preparation, including deploy time. Preparing the browser again replaces the cookie and requires a new approval. If the window expires before enrollment, repeat steps 2–3.
4. In that profile open `/admin`, choose the primary `info@terranode.ca` account, create a passkey with a device lock or compatible security key, then verify it to open the Hub. Only a verified assertion completes enrollment. The pairing approval is consumed permanently. The database stores the credential’s public key and counter. It never receives a biometric or device PIN.
5. Sign out and back in and verify an unrelated account is refused. After enrollment, Google Workspace verifies the owner for everyday access. Keep two-step verification enabled at Google. The portal checks the signed Google identity and the enrolled account ID. Google decides when to ask for a password or additional verification. A signed identity alone does not prove that Google requested a second factor on that visit.

### Node login

With portals enabled, open `/login` and select **Client**, **Vendor** or **Team**. The same screen serves existing `/portal/login` links. A valid session can skip sign-in. To start in one role, use `/login?role=client`, `/login?role=vendor` or `/login?role=team`. Team uses the internal Workspace Google client. Clients and vendors use a separate external Google web client, configured as `GOOGLE_PORTAL_CLIENT_ID` on each Render service. Its authorized JavaScript origin must match that service's exact HTTPS origin. It requests identity only. Keep staging and production Google projects and client IDs separate. When this setting is absent, the same page offers email codes. Selecting a role does not grant access.

**Team sessions** resume in the same browser profile for up to eight hours, with a 30-minute idle limit. The server checks the current enrollment on every request. Reopening a tab or browser does not extend the original expiry. Sign out when finished on shared devices. The Hub requests fresh Google sign-in for sensitive changes after ten minutes. Signing out, revoking a session or replacing the enrollment stops reuse. Neither a password nor a reusable Google token is stored for sign-in.

**Owner keys** are used for initial enrollment and explicit key management at `/login?security=passkey`. The enrollment record also binds Drive and Gmail grants. Keep it intact. Routine access does not require a Terranode passkey. A normal Google sign-in neither approves nor cancels pending key replacement.

Project links select the appropriate role and retain the project when you return to that role. Client and vendor Google identities are pinned to an invited account by Google's stable subject, role and verified email. A Google account using an address outside Gmail or its hosted Workspace domain must confirm a one-time code before first binding. Returning users can open the same role directly while their portal session is valid. Email code delivery uses the saved send-only Gmail connection and expires after 10 minutes.

### Invite a client or vendor on Render

Use **Private administration → Portal access** at `/admin#private-administration`. Use fictional project details. Use a controlled test address. Connect Gmail for email delivery or use the manual option. Only the owner can create or change invitations.

1. Add a client or vendor with their email. For an existing job, pick the corresponding profile. Multiple contacts can share one profile. Each must be invited individually.
2. Choose an existing project under that client, or use **New project**. A project belongs to one client profile. For vendors choose **Assign project**, set the scope and select visible tasks. Assignment alone shares nothing.
3. Choose **Invite** beside the project. Enable only the necessary documents or client quote decisions. The optional last day of access is inclusive in Toronto time. Check the address. **Send invitation** emails the one-time link from `info@terranode.ca` to this one contact. Clear **Email invitation** to **Create link only**. **Add to invite** and **Grant access** update projects without emailing.
4. Copy the setup code before closing the receipt. If sharing manually, send the link to the invited email. Verify the person using an independently known phone number and deliver the code separately. The form checks the entered address but cannot independently verify mailbox ownership. Anyone with all three details could claim the invitation. Never put both secrets in one message, a ticket, logs or the repository.
5. The recipient opens the full link, enters the invited email and setup code, then chooses Google or an emailed one-time code. No QR or passkey enrollment is needed. The link lasts up to seven calendar days including the issue day. The email and Hub show the earlier of that deadline and the last day any shared project is available, in Toronto time. **New link** replaces both secrets immediately. **Cancel invite** withdraws all pending grants for the person.
6. Returning users can choose a role on Node login, open `/client` or `/vendor`, or bookmark a project. A pinned Google account can sign in directly. Email code is the fallback. There is one portal session per browser profile, separate from the owner. Regular sessions last up to 12 hours. **Remember this device** allows up to 30 days with a seven-day idle limit. Use only on private devices.
7. **Edit → Remove project access** affects just one job. **Suspend** ends sessions and pauses all projects. Restoring requires a new sign-in. **Revoke all** clears Google binding, older passkeys and permissions. Reopening archived work requires new grants. Verify identity independently before changing a contact's email address or issuing a replacement invitation.

An open portal checks the current session and document permissions before showing details. Visible pages also keep one background check open. A saved access change wakes that contact’s checks on the same server. Each check ends within eight seconds on the server so the browser can check again for expiry or changes on another instance. These requests do not extend the session’s idle time or hold a database connection while waiting. If the browser goes offline or cannot verify access, it clears the view. A page loaded before this release needs one reload to start checking.

To test suspension, keep a quote visible in a separate client window and choose **Suspend** in the Hub. The client window should clear the quote, project and title and return to sign-in without a refresh. Restore access and confirm a new sign-in is required. Repeat with a vendor invoice. Removing only **Issued quotes** should clear the quote and total while keeping the schedule available.

In Google owner mode on Render, `STAGING_PORTALS` defaults to `on`. Set it to `off` and deploy to close portal and invitation routes while keeping owner access. This switch preserves grants, invitations, passkeys and unexpired sessions. Revoke access before reopening if a credential is compromised. Locked and broker-only staging modes always keep portals closed. The additive `003.sql` migration stores portal public keys separately from the owner's key. When restoring a backup, keep portals off until restored grants and credentials have been checked against later revocations.

### Google Drive filing in staging

1. Use the internal **Terranode Admin Staging** Cloud project with the Drive API enabled. Use a web OAuth client for offline access within that project, separate from the sign-in client. Set its sole redirect URI to the exact staging HTTPS origin followed by `/admin/drive/callback`. Set `GOOGLE_DRIVE_CLIENT_ID` and `GOOGLE_DRIVE_CLIENT_SECRET` on the private Render web service. Use Render's **Generate** control for a separate random `DRIVE_ENCRYPTION_KEY` of at least 32 characters. Keep these service settings outside the Blueprint, Git, browser storage, launch kit and database. Deploy only the staging branch. Missing settings leave automatic filing unavailable.
   Open **Connect Drive → Enable automatic filing** within ten minutes of signing in with the enrolled Google account. Approve the verified owner identity and [per-file access](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) for `info@terranode.ca`. The [server-side code flow](https://developers.google.com/identity/protocols/oauth2/web-server) requests offline access with PKCE and excludes earlier permissions. Verify **Automatic filing is on** after the first renewal.
2. Move only the staging folders created by the app in My Drive. Put **TN - Staging Clients** in **TN - PEOPLE → TN - Clients**, **TN - Staging Vendors** in **TN - PEOPLE → TN - Vendors**, and **TN - Staging Projects** directly in **02 — Projects**. Choose **Check folders**. The server checks the parent IDs, ownership and privacy of all three locations before it files records. Never replace an existing folder with a new one of the same name. Keep the staging tree separate from commercial and residential work.
3. **Projects → Project files** opens the project in **02 — Projects → TN - Staging Projects**. The client folder contains schedules, updates, a form register, an index of linked files, issued quotes, invoices and payments. The vendor section separates each assignment’s scope, schedule and billing. Life Build Canada is the vendor bill-to. The Hub creates private text copies for internal reference. Existing originals remain where you filed them.
4. The client and vendor portfolios open only the matching project section. Each profile under **TN - PEOPLE** also has **02 - Projects** with a named [Drive shortcut](https://developers.google.com/workspace/drive/api/guides/shortcuts) to its own section. The Hub never changes sharing. Saving an edit or client decision queues filing after commit. The app reserves [file IDs](https://developers.google.com/workspace/drive/api/guides/create-file) for folders and records. Native shortcuts use a separate assignment key and target check. Renaming or archiving a project keeps the same folder IDs. Previous assignments remain private for history.
5. **Sync now** rechecks all managed paths. For a missing, shared or changed item, restore its original location, ownership, restricted access and content before retrying. A manual project link is independent and cannot select the upload destination. Filing errors never roll back Hub edits.

The service stores an encrypted renewal credential in `drive_grant` (migration 006). Its encryption key depends on the independent Render secret, origin, client identities, enrolled owner, passkey and grant version. Access tokens stay in memory. The server renews before expiry, on startup and on a rejected access token. It checks for missed changes every minute and retries temporary failures with backoff. Signing out closes the owner session. Automatic filing continues. Gmail uses a separate send-only grant.

**Disconnect** removes the saved renewal credential, cancels unfinished approvals and stops staging writes. It leaves existing Drive files in place. Google [revocation](https://developers.google.com/identity/protocols/oauth2/web-server#tokenrevoke) affects every client in that Cloud project. Use Google Account permissions separately if all project grants should end, including Gmail. For a revoked authorization or completed owner recovery, sign in with the current passkey and approve Drive again. A changed encryption key locks the credential. Restore the correct key or reconnect. Never print credential values in troubleshooting logs.

Keep `drive_items` and `drive_sync` in backups. Before starting a restored service, keep portals off and the Drive settings unset. On a restored copy remove `drive_grant` and `gmail_grant` and clear old sign-in flows before enabling connections. Verify the current owner and all three mappings first. Keep test restores offline. A separate deployment needs separate destinations and a review of the parent fingerprints in `drive-files.mjs`.

### Google Drive filing in production

The production service uses its own database, encrypted Drive grant, app-owned folder IDs and opaque file keys. It never reuses the staging folders. The three approved destination parents are the private **TN - Clients**, **TN - Vendors** and **02 — Projects** folders; their pinned fingerprints are checked before any project record is filed.

1. In the production Google Cloud project, enable the Drive API and allow the `drive.file` scope. The existing production offline OAuth client and encryption key also support Gmail. Do not replace those values merely to connect Drive: the saved Gmail grant is bound to them. The Drive approval requests identity and `drive.file` only; it is stored separately from the send-only Gmail grant.
2. Sign in to production with the enrolled Google account and open **Operating Hub → Drive → Enable automatic filing**. Approve the Google Drive permission for `info@terranode.ca`. The app creates three private folders in My Drive. Move **TN - Hub Clients** into **TN - PEOPLE → TN - Clients**, **TN - Hub Vendors** into **TN - PEOPLE → TN - Vendors**, and **TN - Hub Projects** into **02 — Projects**. Keep the similarly named staging folders where they are. Choose **Check folders**.
3. Confirm **Automatic filing is on** and that Gmail still reports a verified connection. The app checks ownership, restricted sharing, the original parent and each app-created item before writing. Project files and per-person shortcuts use the same reviewed filing plan as staging. Existing files are not adopted, replaced or deleted. Google Photos links remain separate.
4. After a restart, confirm Drive renewal and the latest sync. A project must have its client or vendor assigned before its project folder and private text records can be filed. Filing is a managed reference copy of published project information, not an automatic import of the old Google Forms workbook or an upload of all project photos.

The public Google Forms response tabs were reconciled at the December 2026 cutover: the only two change-request submissions were unsolicited advertising, not client requests; the enquiry, trade, contact, purchase and site-log response tabs were empty. Preserve the original responses. Until the old direct Google Forms links are retired, check the response workbook for later submissions and reconcile genuine records by their source reference before creating profiles.

### Private project photos

In the Hub, choose **Projects → Link photo album**. Open [Google Photos](https://photos.google.com/albums) in the company account. Create or select the project’s album, check its project code and sharing settings, then paste the direct album address from the browser and choose **Save album**. The Hub checks the address and prevents duplicate links. It cannot verify the images or album owner. Keep the album private. Each project supports one album. Shared URLs and search results are rejected.

Use **Google Photos** to open the linked album. To change or unlink it, use the pencil, replace or clear the address and save. The link stays in the owner workspace. Neither portal nor Drive documents include it. No Google Photos API permission, upload or automatic album creation is involved.

### Project email in staging

1. Open **Private administration → Portal access → Connect Gmail** or go to `/admin/mail`. Sign in with Google as `info@terranode.ca`. Choose **Connect Gmail** and approve sending from the owner mailbox. This one-time [offline authorization](https://developers.google.com/identity/protocols/oauth2/web-server#offline) replaces the old temporary connection.
2. Look for **Gmail connected** with the last verified renewal. **Check connection** verifies renewal again without sending anything. The Hub checks at startup and renews as needed before sending. Owner sign-out and staging restarts leave the grant active. A valid quote link can request a code without an owner session. A test email under **Manage connection** is optional, goes only to the owner and includes no code or project data.
3. To stop sending, choose **Manage connection → Disconnect Gmail**. This removes the encrypted credential and cancels pending approval flows in staging. It preserves Drive filing and portal passkeys. Google account revocation can affect other permissions in this Cloud project. After owner account recovery or a revoked grant, reconnect from the owner account. Temporary provider errors keep the saved credential for a later check.

The internal Cloud project needs the [Gmail API](https://developers.google.com/workspace/gmail/api/guides/sending) and [send-only permission](https://developers.google.com/workspace/gmail/api/auth/scopes) `gmail.send`. Only identity scopes accompany that permission. Both integrations use the server-side client, callback and Render key configured above. Each has a distinct state challenge, permission allowlist, encryption context and database record. Staging rejects combined grants. Migration `008.sql` stores the encrypted refresh credential in `gmail_grant` and retires the old session reference on existing quote links. Access tokens stay in server memory. Never store Gmail passwords or tokens in the repository, browser storage or logs.

Owner changes, tests and invitations require a recent owner login. Staging limits sends to 30 attempts per rolling hour, including quote verification codes. A single delivery attempt follows a committed invitation. A failed send leaves a manual sharing option. Check Sent before repeating an unconfirmed delivery. The service never retries a submitted message. Review invitation outcomes in **Security & activity**.

### Security & activity

Open **Private administration → Security & activity** or choose **TN → Security & activity**. The direct staging route is `/admin#security-activity`. On a phone, expand the owner or session summary for details. **Portal access** returns to the contact directory.

- The view is limited to the enrolled Google owner in admin staging. **Refresh** requests a current snapshot. There is no polling to extend idle sessions. Times use the browser’s local timezone.
- Active sessions must match the same Google client, issuer, account and current enrollment and be within both timeout limits. New sessions retain the browser family for display only. **Sign out others** requires confirmation and authentication within ten minutes. This browser stays signed in.
- The activity feed covers recorded owner sign-ins, sign-outs, passkey checks, recovery events and workspace changes. It includes server-rejected passkey checks after Google verification. Google-side failures, cancelled device prompts and anonymous requests are outside this history.
- Filter by event and time period. Each page contains up to 24 events. New saves identify changed areas and their revision. Raw record details, tokens and Google subject identifiers stay out of the response.

### Recover the staging owner's passkey

Use the **TN** account button or **Admin → Owner** to check for pending requests. Try a synced copy of the current passkey first. For a lost key you need the original Google account and control of the correct Render web service. Keep Render protected by MFA with a recovery method independent of the lost device. Forwarding addresses cannot act as recovery accounts.

1. From a trusted device, open `/login?security=passkey` on staging. Choose the original company Google account. At the passkey prompt choose **Lost your passkey? → Request recovery**. The request expires in one hour, including deploy time. Keep this browser profile open. Three requests per owner are allowed per hour.
2. Independently confirm the owner and device. In Dipesh’s Render workspace select **Terranode Operations → staging → admin web service → Environment**. Verify the exact service URL, staging branch and reviewed revision. Set `OWNER_RECOVERY` to the public fingerprint directly from the requesting device. Never approve fingerprints sent by message. Preserve all other settings and deploy the reviewed build. No database changes or `OWNER_ENROLLMENT` edits are needed.
3. Choose **Continue with Google** in that same browser. Create a new passkey and choose **Verify and replace passkey**. Only the final verified assertion retires the previous key, invalidates existing owner sessions and pending Google flows, and opens a new session. The Google account ID cannot be changed this way.
4. Remove `OWNER_RECOVERY` and redeploy after completion, cancellation or expiry. Check the account panel and verify the new key in passkey settings. Review the `owner.recovery.requested`, `owner.recovery.cancelled` and `owner.recovered` actions in the private audit history. The app shows status on demand. It does not send recovery email.

**If you find the old key** choose **Use my current passkey instead** and verify it. Verifying the current key in passkey settings cancels outstanding requests. If you see an unexpected request, verify the current key, check Google and Render account security and remove any approval. If compromise is suspected, suspend staging until ownership and access have been checked.

**If you lose Google access** recover the original Workspace identity through Google first. Never delete the owner binding, reassign it based on email, share cookies or open database access. To deliberately lock the service, remove `GOOGLE_OWNER_CLIENT_ID`, `OWNER_ENROLLMENT` and `OWNER_RECOVERY` and deploy with no broker settings. Verify `/admin` returns 403.

**Separate broker option.** A preconfigured OIDC broker can still use the four owner variables below, with the staging origin plus `/auth/callback/owner` and an HTTPS signing key endpoint. Use one provider at a time. Client and vendor login, invitations and grant routes remain disabled in this broker-only mode.

## Full portal configuration outside Render

Use a separate Node web service and a dedicated PostgreSQL database. Keep the public static service and the existing Apps Script triggers unchanged. Build with `npm ci --include=dev` because esbuild bundles the private pages at startup. Set secrets in the host’s environment.

| Variable | Value |
| --- | --- |
| `APP_ORIGIN` | Canonical HTTPS origin without a trailing slash |
| `DATABASE_URL` | Dedicated staging PostgreSQL connection string on a private network with appropriate TLS settings |
| `OWNER_OIDC_ISSUER`, `OWNER_OIDC_ID`, `OWNER_OIDC_SECRET` | Confidential owner application with callback `/auth/callback/owner` |
| `OWNER_SUBJECT` | Independently verified stable subject of the owner in that issuer |
| `PORTAL_OIDC_ISSUER`, `PORTAL_OIDC_ID`, `PORTAL_OIDC_SECRET` | Separate confidential client for external users with callback `/auth/callback/portal` |
| `PORT` | Host-provided listener port |

Register both callback URLs under the canonical origin. Use a managed OpenID Connect broker with Google Workspace as the owner connection. Map trusted upstream claims into the signed owner ID token. The service requires the pinned issuer and subject, verified `info@terranode.ca`, `hd=terranode.ca`, `idp=https://accounts.google.com`, an `amr` array containing `mfa` and a recent `auth_time`. The forwarding addresses dp and ms are reserved. Owner access changes and financial actions require authentication within ten minutes. Configure external Google, Apple, Facebook and email sign-in with verified emails at the broker. Disable automatic linking by email.

Run `npm run migrate:operations` once against the isolated database, then `npm run start:operations`. Use `/health` with the canonical host. Hosted staging starts empty and has no test sign-in. Run `npm run check:operations` separately for the synthetic HTTP and database tests. Run `npm run check` and `npm run build` in a complete checkout.

## Recovery and remaining work

### Verify a staging backup

1. Record the staging service commit, source database, UTC time and latest available restore point under **Recovery**. [Render’s continuous recovery and logical exports](https://render.com/docs/postgresql-backups) have different retention windows. Starting point-in-time recovery creates another database. Confirm capacity and cost before starting one.
2. Before migrations, create a logical export. Keep downloads out of the repository, Drive and shared folders. Record a checksum. Inspect the archive paths and table of contents before extraction and restore. Use a private disposable instance of the same PostgreSQL major version with TCP disabled and a non-superuser restore role. Never target the source.
3. Restore the extracted database directory with `pg_restore --format=directory --no-owner --no-privileges --exit-on-error --single-transaction` and an explicitly selected local socket, role and empty destination. Check the workspace revision, primary and foreign keys, indexes, owner binding, audit history, project and contact counts, grants and quote totals. The automated tests cover fictional project data separately.
4. **On the isolated copy only** clear `sessions`, `logins`, `invitations`, `quote_links`, `drive_grant` and `gmail_grant` before use. Confirm the owner binding and history remain intact. An older export may contain a retired passkey. Compare the last enrollment or replacement to the incident timeline and keep access locked until the current credential has been independently verified. Remove any stale recovery or enrollment approvals before reopening.
5. For a drill, record the results, stop the disposable instance and remove its data and local archive. For an actual rollback, stop writes, reconcile later changes, verify the selected service revision and private database binding, and reissue necessary invitations after access checks. Never change public services, DNS or the external database allow list as part of this drill.

Use the [private launch checklist](LAUNCH.md) to track the workbook comparison, register dry run, production setup, recovery and pilot.

Implementation references include [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html), the [Google identity claims guide](https://developers.google.com/identity/openid-connect/openid-connect), [openid-client](https://github.com/panva/openid-client/blob/main/examples/oidc.ts) and [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

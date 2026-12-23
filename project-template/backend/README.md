# Terranode operations staging

This service runs separately from the public site, the standalone design previews and the live Google Workspace scripts. It is for fictional records and non-binding financial tests. No mail is delivered.

## Try it on one computer

Use Node 22 or newer. From the repository root run `npm ci`, then `npm run stage:operations`. Open the [local Operating Hub](http://127.0.0.1:4475/admin) and choose **Open test workspace**. Anyone with access to this computer can use the test owner. Use fictional names and addresses ending in `@example.com`.

1. Open **Cedar House**. Choose **Quotes → Review & save → Save revision**. The example estimate has CAD 7,800.00 in costs, 10% markup and 13% HST. Its subtotal is 8,580.00 and its total is 9,695.40. Change the rates in Estimate and save another revision to see the previous one close.
2. In **Operating Hub**, choose the project’s shield or **Private administration**. Choose Jamie Parker and **Invite**. Select **Issued quotes** and optionally **Allow accepting and declining quotes**. Invoice visibility is separate. Create the invitation and copy the one-time link. **New link** replaces it.
3. Open the link in another tab on this computer. Enter `jamie@example.com` to test the client experience. Open the quote and confirm a decision. The project URL remains usable after sign-in while access is valid. Use **Remember me** only on a personal device.
4. Repeat for Sam Foster at `sam@example.com` and Alex Hayes at `alex@example.com` in separate browser profiles. Each vendor sees a different task. One browser profile has one portal session and a separate owner session. Signing out of one leaves the other open.
5. Return to the Hub. Check the decision and access history. Remove one vendor’s project or suspend that person. Reopen the bookmark as that vendor. The other vendor and client retain access.
6. For a blank template, choose **New project** and create or select a client. Use **Assign vendor** to set the scope and visible tasks. Add a contact email in administration before inviting them. Archiving ends project grants. Reopening requires new grants.

The local service binds to loopback. Its untracked PGlite database lives under `project-template/backend/.local/postgres`. Stop the server before copying or moving the directory. To try a fresh workspace, move the directory aside first. Never load company records here or expose this process over a tunnel.

## Who owns each record

| Record | Owner and boundary |
| --- | --- |
| Projects, contacts, assignments, costs, schedule, six Hub forms and portfolios | The owner edits staging records. Existing form responses and Sheets remain separate. |
| Identity and access | The sign-in provider verifies identity. PostgreSQL binds each account to issuer, subject, email and role. An assignment and an unexpired grant are both required. Changing the contact email removes previous access. |
| Client | Shared updates, project schedule and progress. Issued quotes, decisions and invoices each require permission. |
| Vendor | Only their work scope, instructions and assigned tasks. Their submitted invoices and payments require permission. |
| Quotes | The server recalculates the review with the template model, stores the snapshot and tracks decisions separately. Each project can have one accepted quote. |
| Invoices and payments | Owner inputs live with the project or vendor assignment. The service checks new bills against the signed quote or vendor submission and checks payment history before saving. No payment is processed. |
| Drive, Photos, originals, public stories | Unchanged. Only the owner has project Drive folder links. No media, raw folder IDs, source files, credentials or internal pricing fields are supplied by the portal APIs. |

The Hub still saves the whole editor state under one workspace revision. Competing changes are rejected and require a refresh. Preserve unsaved edits before reloading. Server-side permission tables, issued quote snapshots and audit events are outside that editable state. For larger teams, split draft writes by project before scaling.

## Owner-only staging on Render

Use [the staging Blueprint](render.staging.yaml) from the draft branch as a new project, with automatic sync off. It creates a protected staging environment in Ohio, a Node web service and a dedicated 1 GB PostgreSQL 18 database. It does not manage the public sites, domains or DNS. Both the Blueprint and service need manual updates. Before deploying a revision, check its commit and confirm the plan only touches staging.

Render supplies the HTTPS origin and the database URL. The web address is internet reachable. The database has an empty external IP allow list. Staging accepts only the dedicated internal database name and host format. The driver requires TLS on this connection using [Render’s self-signed internal certificate](https://render.com/docs/postgresql-creating-connecting#internal-connections), which encrypts traffic without verifying the server certificate. The build runs synthetic tests, then the pre-deploy command creates the schema without importing test data. The local identity chooser cannot run on Render.

1. After the first deploy, verify that `/health` returns only `{"ready":true}`. Readiness confirms the database connection and workspace row. It does not certify sign-in. With no owner settings, `/admin` returns a locked page with status 403. Drafts, scripts and authentication endpoints remain inaccessible. Client, vendor, invitation and grant routes return 404 throughout owner-only staging.
2. Register the exact Render HTTPS origin plus `/auth/callback/owner` at the trusted identity provider. Require the Google Workspace and MFA claims described below and an HTTPS signing key endpoint (`jwks_uri`) for ID token verification. Set `OWNER_OIDC_ISSUER`, `OWNER_OIDC_ID`, `OWNER_OIDC_SECRET` and the independently confirmed `OWNER_SUBJECT` together in the staging web service’s Environment panel. Keep secrets out of Git, chat and logs. A partial configuration fails startup. No external portal settings are needed.
3. Deploy and verify the running revision. Test sign-in with the owner, confirm **Private administration** opens, add a fictional contact, reload and sign out. Confirm a second browser cannot open the draft and the forwarding aliases have no separate access. No invitations are available. Do not connect real records or files.
4. To lock the service again, remove all four owner settings together, deploy, confirm the locked page, and clear the staging `sessions` and `logins` tables before re-enabling access. Suspend just the staging web service if immediate isolation is needed.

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

Before a hosted migration, capture a private backup of the staging database and record the running commit. Restore into a separate empty database first. In the restored copy clear sessions, login flows and invitation tokens, verify project counts, grants, audit events and quote totals, and reissue pending links. To roll back, stop writes, restore the previous service commit with the verified pre-change database and reconcile any later changes before reopening. The local automated restore test covers an embedded database with fictional records only.

Before real use, verify the hosted identity claims and recovery process, provider configuration, database permissions, backups, request limits and logging. Complete workbook parity for scope options and rounding, then dry-run the register migration and reconcile IDs, amounts and duplicates. Live intake, Drive files, Photos, public project links, vendor uploads, community content and sending invitations remain disconnected.

Implementation references include [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html), the [Google identity claims guide](https://developers.google.com/identity/openid-connect/openid-connect), [openid-client](https://github.com/panva/openid-client/blob/main/examples/oidc.ts) and [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

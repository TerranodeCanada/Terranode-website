# Terranode · Private launch checklist

**Live now.** Native website enquiries, [Node login](https://portal.terranode.ca/login) and the private portals run on the production service. The public marketing site deploys separately. Staging contains a demo, private historical references and a pending proposal. Keep it owner-only except for existing demo assignments. See [the contact release notes](CONTACT-RELEASE.md) for intake controls and rollback.

## What works today

| Workspace | Available to authorized users | Keep in mind |
| --- | --- | --- |
| Owner | Operating Hub, Master Project Template, six operations forms, portfolios, portal access and activity | Google Workspace protects routine sign-in. The enrollment key is used for setup and recovery. Forwarding aliases are not separate owners. |
| Client | Assigned projects, shared progress, schedule, issued quotes and invoices | Quote viewing by email code is separate from approval. Approval requires an invited client session and decision permission. |
| Vendor | Assigned scope, selected tasks and permitted invoices and payments | Administration records bills and payments. No money moves through the Hub. Vendor uploads are separate future work. |
| Storage | PostgreSQL records, project files in 02 — Projects, client and vendor shortcuts in TN - PEOPLE, owner-only Google Photos links | The staging folders are separate from company originals. A link to an album does not upload photos or share them with a portal. |

## Walk one job through staging

Use [Projects](https://terranode-admin-staging-rgsi.onrender.com/admin#operating-hub) and controlled identities only. Use an isolated copy for a disposable rehearsal if the hosted workspace cannot remove a test record without affecting history. Archiving retains records.

- [ ] **Start a job.** Create one client and project. Reopen it, confirm the project ID, and check that the new client has no portal access. Start a second job for the same profile without creating a duplicate.
- [ ] **Price and schedule.** Enter measured, pack-rounded and fixed-price items. Hide a line and a price, review all four options and compare the subtotal, HST and total with the reference workbook. Move a task and resize it from each end.
- [ ] **Review both portals.** Use the owner's previews first. For a live walkthrough use approved test recipients. Verify the client sees only published work, the vendor sees only assigned work, and neither sees private notes, rates, costs, Drive IDs or photo albums. Suspend access with a document open, then restore and revoke it.
- [ ] **Approve and bill.** Accept the alternate option. Confirm the Hub updates and sourcing and actual costs follow the accepted work. Compare the saved quote, milestones, an approved change, selected items, partial payment and final balance. Check vendor billing to Life Build Canada separately.
- [ ] **Close the job.** Check both project shortcuts and the filed documents in the correct private folders. Verify each portfolio and archive, then remove only rehearsal data. Retain the audit trail. Record discrepancies and exact cent differences without copying client details into GitHub.

## What to promote

The staging data is a reference set. The production database, Google grants and project roots are separate. Never replace a production database with staging or move a whole staging folder into production.

1. Match real projects to existing production records by stable identity. Check addresses, clients and existing assignments. Exclude both demo projects, rehearsal backups, unverified client placeholders, test invoices and permissions. Keep an unaccepted quote as a proposal.
2. Rebuild approved links against the production workspace. Keep Google Photos private to administration. Confirm all return links use the intended host. Historical projects have a small Project links page. A live master belongs to the working project.
3. Keep [Business Development](OUTREACH.md) in staging. Moving that integration to a production service requires separate authorization and release configuration. Do not copy grant rows.
4. Record the production revision, take a recovery point, and retain the prior working routes and forms. After any release, check public pages, signed-out boundaries, owner access, role isolation and accepted quotes. On a failed check, halt new imports and invitations, return to the prior revision, preserve incoming submissions and reconcile writes before retrying.

## Before the first real project

1. **Reconcile records.** The initial Forms review found two unsolicited submissions and no client work to import. Monitor the old workbook for late submissions. Reconcile any other source spreadsheets and Drive records by project, assignments, open balances and document references before bringing real work into the Hub.
2. **Check production.** Confirm [automatic filing](https://portal.terranode.ca/admin/drive), [send-only Gmail](https://portal.terranode.ca/admin/mail), and client and vendor access for the pilot. Confirm the invoice payee and HST registration details with the owner. Payment instructions and any unverified account suffix remain blank.
3. **Prove recovery and privacy.** Follow the [restore drill](README.md#verify-a-staging-backup) on a separate copy. Record the restore time and verify account recovery, session expiry, logs, notification limits and cross-project access. Make sure a restored copy cannot send email or write to live Drive.
4. **Pilot and release.** Run one owner-approved project with a controlled client and vendor. Confirm the documents and balances, identify who handles issues and document how to stop invitations, reconcile new writes and revert the application. Keep the public site available during the pilot.

The original community area, additional social sign-ins and published project stories are separate decisions. Keep private project pages and files out of the public Projects page. Publish only approved content through the website's publishing process.

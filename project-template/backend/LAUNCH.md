# Terranode · Private launch checklist

**Current stage — private staging.** The next review is one complete fictional job on a phone and laptop. Keep the public website, DNS, live spreadsheets and existing company folders unchanged during this review.

## What works today

| Workspace | Available in staging | Keep in mind |
| --- | --- | --- |
| Owner | Operating Hub, Master Project Template, six operations forms, portfolios, portal access and activity | Google Workspace and the owner passkey protect administration. Forwarding aliases are not separate owners. |
| Client | Assigned projects, shared progress, schedule, issued quotes and invoices | Quote viewing by email code is separate from approval. Approval requires the invited account, a passkey and decision permission. |
| Vendor | Assigned scope, selected tasks and permitted invoices and payments | Administration records bills and payments. No money moves through the Hub. Vendor uploads are separate future work. |
| Storage | PostgreSQL records, private Drive filing under TN - PEOPLE, owner-only Google Photos album links | The staging folders are separate from company originals. A link to an album does not upload photos or share them with a portal. |

## Walk one job through staging

Use [Projects](https://terranode-admin-staging-rgsi.onrender.com/admin#operating-hub) and controlled identities only. Use an isolated copy for a disposable rehearsal if the hosted workspace cannot remove a test record without affecting history. Archiving retains records.

- [ ] **Start a job.** Create one client and project. Reopen it, confirm the project ID, and check that the new client has no portal access. Start a second job for the same profile without creating a duplicate.
- [ ] **Price and schedule.** Enter measured, pack-rounded and fixed-price items. Hide a line and a price, review both options and compare the subtotal, HST and total with the reference workbook. Move a task and resize it from each end.
- [ ] **Review both portals.** Use the owner's previews first. For a live walkthrough use approved test recipients. Verify the client sees only published work, the vendor sees only assigned work, and neither sees private notes, rates, costs, Drive IDs or photo albums. Suspend access with a document open, then restore and revoke it.
- [ ] **Approve and bill.** Accept the alternate option. Confirm the Hub updates and sourcing and actual costs follow the accepted work. Compare the saved quote, milestones, an approved change, selected items, partial payment and final balance. Check vendor billing to Life Build Canada separately.
- [ ] **Close the job.** Check both project shortcuts and the filed documents in the correct private folders. Verify each portfolio and archive, then remove only rehearsal data. Retain the audit trail. Record discrepancies and exact cent differences without copying client details into GitHub.

## Before the first real project

1. **Reconcile the source records.** Dry-run the approved Drive and Sheets import in isolation. Match project IDs, clients, vendor assignments, open balances and document references. Resolve duplicates. Decide which source receives new form submissions at cutover.
2. **Prepare production independently.** The current [hosting check](hosting.mjs) and [Blueprint](render.staging.yaml) deliberately target staging. Configure a dedicated private production service, database, domain, credentials, passkeys and storage destinations. Keep staging locked to its own resources. Review the final sender, billing entity, HST details, quote wording and payment terms with the owner.
3. **Prove recovery and privacy.** Follow the [restore drill](README.md#verify-a-staging-backup) on a separate copy. Record the restore time and verify account recovery, session expiry, logs, notification limits and cross-project access. Make sure a restored copy cannot send email or write to live Drive.
4. **Pilot and release.** Run one owner-approved project with a controlled client and vendor. Confirm the documents and balances, identify who handles issues and document how to stop invitations, reconcile new writes and revert the application. Change public links only after a separate release decision.

The original community area, additional social sign-ins and published project stories are separate decisions. Keep private project pages and files out of the public Projects page. Publish only approved content through the website's publishing process.

# Master Project Template

For the database-backed Operating Hub and the client and vendor portals, see [Operations staging](backend/README.md). Run `npm run stage:operations` for a local workspace with fictional records.

## Standalone design review

This interactive prototype is part of the Terranode website repository. It uses Terranode's existing photography, display type, sans serif and marks. It sits outside the public build. The fictional Cedar Ridge project is for trying the controls. It makes no calls to Workspace, Drive, Photos, suppliers or clients.

Run `npm ci` and `npm run preview:project` from the repository root with Node 20 or later. Open http://127.0.0.1:4471/. Set PORT to use another isolated set of sample records. The loopback server saves committed edits in the system temporary directory under `terranode-template-review-<port>/demo.json`. A reload recovers committed data until the temporary directory is cleared. Competing edits use a shared revision counter. Fields in an open dialog are committed on Save. Use sample information only.

For a single-file review copy run `node project-template/preview.mjs --export /tmp/Terranode-review.html`. Append `--estimate`, `--quotes`, `--schedule`, `--sourcing`, `--invoices`, `--actual-costs` or `--project-settings` to start on that page. The invoice export includes a fictional accepted quote, a paid invoice and a partial payment. This embeds the sample, local brand assets and styles. Open it directly in a browser. Changes in this version last until reload. Never distribute a copy with actual project information.

## Project navigation

On a computer, use the sidebar and collapse it for more room. On narrower screens the same eight sections appear below the project name. On a phone, swipe the section names or use the arrow to switch between the two groups of four. The menu opens the complete list. Client and Vendor preview the project without granting access.

For layout changes, check a new project and a populated one at 320, 390, 768, 1024, 1280 and 1440 pixels. Check both scope options, long totals, the saved quote actions and partial payments. Confirm that navigating away from unsaved settings still prompts for a decision. Use the sample preview for edits. The shared project layout is in [workspace.css](workspace.css), with the detailed table, document and form styles kept alongside their respective sections.

## Operating Hub

Choose **Operating Hub** in the sidebar or project switcher, or open http://127.0.0.1:4471/#operating-hub to use the existing local projects. To try a fuller fictional portfolio without changing that workspace, run `node project-template/preview.mjs --operating-hub` from the repository root and open http://127.0.0.1:4474/#operating-hub. To create a self-contained review copy, run `node project-template/preview.mjs --export /tmp/Terranode-Operating-Hub.html --operating-hub`. The file version resets on reload.

- **Projects** searches names, IDs, locations, leads, clients and assigned vendors. Filter by phase or choose **Needs attention** for late work, unpaid overdue invoices, pending quotes and projects on hold. Select a row for its details. On small screens use the back arrow to return to the list. The action bar stays available while long lists scroll.
- **New project** starts a blank Master Project Template. Choose an existing client or create one. A Drive folder link or ID under quote settings opens the folder in a separate tab for the administrator. It does not change Drive permissions. Select **Open project** to edit the template, or open the schedule, quote or balance directly.
- **Clients** and **Vendors** keep contact details, follow-ups, private notes and linked projects together. Start a project from a client profile or choose **Assign project** from a vendor profile. An assignment specifies the scope, site instructions and visible tasks. The eye opens the corresponding preview. Only an explicit assignment links a vendor to a project.
- **Archive** asks for confirmation and an optional closeout summary. Archived projects stay in the portfolio with read-only schedule and document views. Reopen a project to resume editing. Removing an assignment or archiving a project does not erase its invoices.

Existing projects without a client ID receive separate profiles even when their client names match. Client name corrections in Project settings retain the profile. Use Clients to rename a shared profile. For projects with saved client documents, changing the assigned client is disabled. Saved documents retain their original details.

## Forms in the Operating Hub

Open **Forms** in the Hub, or visit http://127.0.0.1:4474/#forms for the sample portfolio. Use http://127.0.0.1:4471/#forms for the regular project preview. A self-contained session copy can be built with `node project-template/preview.mjs --export /tmp/Terranode-Forms.html --forms`.

Choose a form on the left or select a saved entry under **Form activity**. On a phone use **Activity** to switch lists. Search by project, contact or response text and filter by form or status. From a project use **Forms** in its Hub details or **Quick add → Project forms** in the template. Client and vendor profiles also open a filtered list with the relevant details filled in. Clearing the record filter returns to all forms.

Typing saves a draft in the local preview. **Save draft** returns to the drafts list. Check the save indicator before closing. Reopen a draft to continue or confirm its removal with the bin button. The single-file version holds drafts only until reload. **Autofill** copies directory details into enquiries and registrations. Permission must be confirmed for the selected contact.

| Operations System form | Hub result |
| --- | --- |
| New Client & Project Enquiry | Check possible duplicates and choose a client profile during review. Conversion creates one new blank project linked to that client. |
| Vendor & Trade Partner Registration | Review qualifications and create or link a vendor. Project assignment is a separate action. |
| Client Contact Log | Store a dated interaction and optional next action on the project and client. Complete follow-ups without replacing existing profile reminders. |
| Site Log | Save work, issues and next actions privately. Write and confirm a separate summary to show in the client preview. Remove it without deleting the log. |
| Purchase Request | Approve with a reference to add a non-quoted sourcing item to the accepted option, or the selected option before acceptance. The requested amount is informational. Recording an expense requires a separate cost and receipt or invoice reference. |
| Project Change Request | Record approval evidence, an estimate description, optional internal cost, nonnegative price addition and a signed shift to one unfinished task’s finish. Preserve the original amounts, task finish and issued documents. |

The field lists and choices follow the Operations System intake setup and the six response headers. The preview uses local sample entries and the existing revision-checked draft store. It does not read live responses, write to Google Sheets, issue approvals externally, send notifications or change the existing Google Forms or website bindings. Keep it internal and use fictional data. Production intake still requires authenticated routing, source response IDs, server-side permissions and deduplication before switching destinations.

## Client Portfolio Archive

Choose **Clients** in the Operating Hub, then select a client. Try the [Parker Family walkthrough](http://127.0.0.1:4474/#client-portfolio) or open the [regular preview](http://127.0.0.1:4471/#client-portfolio). For an offline review copy, run `node project-template/preview.mjs --export /tmp/Terranode-Client-Portfolio.html --client-portfolio`.

- **Overview** shows current and archived work side by side. Select a project to narrow the documents and history to that job. Select **All projects** to return to the full portfolio. Select the balance to see unpaid invoices or the contact name to see the people on file.
- **Projects** lists every job under the client's profile ID. Search addresses, names or project numbers and filter by year or archive status. Open a schedule or view the saved closeout. **New project** uses this client and starts with a blank scope and no vendor assignments.
- **Documents** includes issued quotes and invoices, approved changes, closeout summaries and manually linked Drive files. View the original amounts, payment details and decisions. Print a quote or invoice from the viewer. **Link document** saves a file URL against the client or a current project. Existing project folders open separately in Drive.
- **History** gathers dated project activity, submissions, follow-ups, decisions, payments and private notes. Select an event to read its source. **Add note** records an entry for the client or a current job. **Forms** opens the client's form activity and drafts.

Profile contacts, notes and Drive links stay within the local administrator preview. Adding a contact grants no access. The archive does not import Drive content or change file permissions. Production use still requires server-side authorization and durable storage.

## Vendor Portfolio Archive

Choose **Vendors** in the Operating Hub or open the [Northline Millwork walkthrough](http://127.0.0.1:4474/#vendor-portfolio). The [regular preview](http://127.0.0.1:4471/#vendor-portfolio) uses your existing local vendor directory. Build an offline copy with `node project-template/preview.mjs --export /tmp/Terranode-Vendor-Portfolio.html --vendor-portfolio`.

- **Overview** lists the next invoices due and the latest payments. Select **Invoiced**, **Paid** or **Outstanding** to inspect the matching records. Select a project to narrow the totals, invoices, payments and history to that job.
- **Projects** groups current work separately from completed projects, archived jobs and ended assignments. Select a project to review its scope, instructions and assigned schedule. Completed jobs with an active assignment remain available for final billing. Archived and removed assignments are read-only.
- **Invoices** shows the total billed and the remaining balance. Record a vendor invoice against an active assignment. Open an unpaid invoice to record a partial or full payment. These controls use the same records as **Manage vendors** in the administrator preview. No funds move.
- **Payments** lists each receipt separately by date. Select a payment to see the invoice and its payment breakdown. Invoice numbers can repeat on different projects. Search or filter by project and year to distinguish them.
- **History** brings together recorded assignment changes, forms, decisions, invoices, payments and private notes. Earlier assignments without dated events show the history available on file.

The archive uses vendor IDs and project IDs. It keeps closed assignments in admin reporting without restoring portal access. Adding an internal note or contact never changes access or client billing. The walkthrough uses fictional data and the same temporary storage as the Hub.

## Private Administration

Choose **Private administration** in the Operating Hub (**Admin** on small screens). Open the [sample directory](http://127.0.0.1:4474/#private-administration) or the [regular local workspace](http://127.0.0.1:4471/#private-administration). For a self-contained review copy, run `node project-template/preview.mjs --export /tmp/Terranode-Private-Administration.html --private-administration`. Use fictional contacts only.

- Search by person, email, company or project. Filter by portal and access status. The shield on a project shows the assigned team. The shield on a portfolio or contact selects that person. **Quick add → Manage access** opens the same directory from a project.
- **Add contact** uses an existing profile or creates one. Each person has separate permissions. Creating a contact or assigning a job gives no portal rights. Assign work to a vendor or create a client project directly in this screen.
- Choose **Invite** on a project. Clients see progress, schedules and shared updates. Vendors see their scope, site instructions and assigned tasks. Issued quotes are optional for clients. Invoices and payments are optional for either portal. The optional last day is inclusive.
- **Resend** renews a sample invitation for seven days. **Simulate acceptance** activates the selected projects. **Preview** opens a read-only view limited to that person's current permissions. The regular Client and Vendor design previews remain available to the administrator independently.
- **Edit → Remove project access** leaves other jobs alone. **Suspend** blocks the whole account until restored. **Revoke all** or changing the email requires a fresh invitation. Archiving, changing clients or removing a vendor assignment ends the corresponding grants. **Access history → View all** shows the local record of changes.

This is a simulation inside the admin preview. It sends no invitations, creates no live logins and changes no production permissions. The owner label uses info@terranode.ca. The dp and ms forwarding aliases are not independent identities. The local history is illustrative and has no authenticated attribution. Keep the review files private.

## Walkthrough

1. Use the project switcher to start from a blank project, or open Estimate in the sample.
2. Open Estimate directly at http://127.0.0.1:4471/#estimate. Edit quantities, units, waste, all five rates, markup, sell prices and quote display in the same worksheet. Enter moves down a numeric column and Shift+Enter goes up.
   - Choose Base or Extended. Enter a fixed price before HST for that scope or clear it to restore markup. A fixed line keeps its own selling price. The remaining amount is divided among other lines by estimated cost, rounding running shares to cents in the original line order. Each option remembers its own total. Excluded work retains its share of the estimate but drops off the quote. When the totals differ, the summary shows both profit figures.
   - A fixed price below the fixed line total or a balance with no costs to divide it across leaves the draft editable. Correct the warning in Estimate before issuing a quote. Saved revisions and existing invoices keep their original amounts.
   - Select a description to enter measurements or a pack size. Entering a quantity directly clears the measurements. The full product of the dimensions is used for costing. Waste is applied to material only. The pack ratio rounds to nine decimals before rounding up to the next whole pack. Sourcing shows both packs and units.
   - Drag the six dots on a row to move it. Drop on a green category heading to add it at the end, or use the insertion line to place it above or below another item. On desktop you can also drag the item name. Hold near the edge to scroll. Additional categories appear at the bottom while dragging.
   - Click or tap the dots, or focus them and press Enter, to choose any category and position. Escape cancels a drag. Undo restores the previous order, category and filters.
3. Use Client quote to show an item with its price, show the item only, bundle it into the category or exclude it. Setting client quote visibility for a whole category affects only the rows shown by the current filters. Review the client document with Preview quote. Hidden prices and lines still contribute to their group totals. Excluded lines stay in project cost. Select Quote details to open the full proposal. Returning to the same Estimate scope restores filters and scroll position.
   - Open Quotes directly at http://127.0.0.1:4471/#quotes. The client note and validity update the proposal as you type. Leaving each field saves it to the project for both draft scopes. Print / PDF uses just the displayed proposal.
   - Choose Review & save to check the amount and see the change from the last revision in the same scope. Save revision adds a snapshot to the sample client view without sending a message. The previous pending revision of the same scope becomes superseded.
   - Pick a saved copy in Revision history to view the original prices, terms and decision. View as client opens that exact version. Confirm a sample acceptance or decline on a pending version. Acceptance closes any other pending options. Choose Working draft to resume editing.
4. Open Schedule at http://127.0.0.1:4471/#schedule. Drag the middle of a bar to move it, or a handle to adjust one endpoint. The dates include both the start and finish. Release to save. Escape cancels a drag. Undo restores the previous edit.
   - Focus the bar or either handle and use Left or Right for one day. Hold Shift to adjust by a week. Select the task name for exact dates and ownership. Use the status icon to update progress.
   - Use the time controls to zoom or move the date range. Hold a bar near an edge to pan. Fit project shows every task. The client timeline is read-only.
5. Open Sourcing at http://127.0.0.1:4471/#sourcing. Edit suppliers, dates, lead times and order status directly. Select a material for its reference. Planned quantities include waste and pack rounding.
   - Until a client accepts a quote, Sourcing and Actual costs follow the selected estimate option. After acceptance, both pages use the accepted option and shared items. Click the Accepted badge to view the signed-off quote. Changing the Estimate preview leaves the plan in place.
   - The plan uses current item quantities and costs, including internal purchases. The issued quote and invoices retain their saved amounts. An open admin page updates after a client decision once you finish editing.
   - A linked material follows its task's start date. Changing the finish alone leaves that date unchanged. Switching back to Manual date or removing the task keeps its last delivery date. The fresh sample includes linked deliveries. Existing saved records keep their original dates until explicitly linked.
   - Lead time counts calendar days. Zero means same-day ordering. Blank means the order date is unknown. Due now includes outstanding orders due by today and ordered items whose delivery dates have arrived.
6. Open Invoices at http://127.0.0.1:4471/#invoices. Pick a milestone from Schedule or enter a description. Enter a dollar amount before HST, a percentage of the whole quote, or choose Remaining. Edit the due date directly or choose payment terms. The preview updates while you type. Leaving a field saves the private draft locally for that quote revision.
   - Before acceptance, use Open quote to save a revision. A pending revision can be reviewed in Client view. A draft stays out of the client preview. Only the accepted quote can be invoiced.
   - Review & save shows the proposed client copy. Save sample invoice adds a numbered copy to history and the sample client view. Print / PDF includes only the displayed invoice. HST is rounded per invoice using the quote's saved rate. Contract and unbilled amounts are before HST. Paid and outstanding amounts include HST.
   - Open History, select an invoice and choose Record payment. The default covers the balance. Enter a smaller amount to record a partial payment. Payment history lists individual entries. The simulation does not send invoices or move money.
7. Open Actual costs at http://127.0.0.1:4471/#actual-costs. Enter the total spent to date in CAD before HST in each cost type. Each amount replaces the previous one. The estimate below the field includes applicable quantities, waste and pack rounding. An up arrow marks a cost type above estimate. The item difference compares the sum of the five inputs with its estimated cost before markup.
   - Changes appear as you type and save when you leave a field. Use Tab to move across, Enter to move down, Shift+Enter to move up, Escape to cancel or Undo to restore the last edit. Next unlogged jumps to the next item without recorded costs.
   - Enter up to four decimals per cost type. The five amounts are added before the line total rounds to cents. Two entries of $0.005 on one line total $0.01. Those entries on separate lines total $0.02. Estimated costs still round each rate component independently.
   - Zero is a recorded cost. Clear all five fields to mark an item unlogged. The summary compares actuals with the full estimated costs of logged items in the planning option, including partly entered items. Filters affect the visible rows and category subtotals. A category shows a difference once all its visible items have entries.
   - Expand Review to see costs on the other option and the combined amount recorded across both options. Only the planned items count toward coverage and variance. Shared items count once.
   - Use the receipt icon for an internal reference or note. No notes finds logged items without either. Over finds items above their total estimate.
8. Open [Project settings](http://127.0.0.1:4471/#project-settings) from the sidebar or the pencil on Overview. Change the project name, ID, client, location, phase or cover to see the updated project header. Editing a client name does not grant access.
   - Pick Base or Extended and adjust markup, HST or quote validity. The total shows the difference from the current working draft. Fixed sell prices stay fixed. The client note and pricing settings apply to both scopes. Preview quote opens a read-only draft using your edits. Saved revisions, accepted quotes and invoices keep their original details.
   - On a phone, switch between Project and Pricing & quote. Both sections share the same edits. Save changes (or press Cmd/Ctrl+S in the form) applies them together. Discard restores the saved fields. Undo reverses the last settings save. Leaving the page with edits prompts you to save, discard or keep editing.
9. Choose Client view from the project header, or open the [local client preview](http://127.0.0.1:4471/#client-view). Exit preview returns to the previous workspace. The preview follows the selected project and does not create sample records for it.
   - Progress counts completed tasks equally. The percentage stays below 100 until all tasks are complete. The dashboard shows up to six tasks on a timeline and prioritizes current and upcoming work on phones. Full schedule lists every task with its dates and status.
   - Open a quote to review the saved proposal or try a sample decision. Pending versions appear first. Open an invoice to see the total, payments and balance. Unpaid invoices appear first by due date. Expand older documents below the visible rows.
10. Choose Vendor view beside Client view or open the [local vendor preview](http://127.0.0.1:4471/#vendor-view). On a project with no vendors, choose Assign vendor or explore the fictional sample. Exit preview returns to the original workspace.
   - Enter a company or select an existing one to reuse its ID across projects. Add the scope, one item per line, any site instructions and the schedule tasks this vendor should see. The vendor sees the project cover, location, phase and selected tasks. Dates and status follow the Schedule page. Typing a supplier, trade or responsible party never assigns work.
   - Select a project in My projects. On phones the switcher is on the project cover when more than one project is assigned. Full scope includes site instructions. Full schedule lists all assigned tasks. Open an invoice for its total, payment history, outstanding balance and print view.
   - In the internal preview, Manage lets you switch vendors, edit the selected assignment, assign another vendor, record a submitted invoice or record a payment. Enter the full vendor invoice amount including tax. This separate ledger does not change client billing or Actual costs. Removing an assignment hides that job from the vendor preview. Reassigning the same company restores its previous invoices.

## Read-only walkthrough

Run `node project-template/preview.mjs --client-view` for a separate [client example](http://127.0.0.1:4472/). Run `node project-template/preview.mjs --vendor-view` for the [vendor example](http://127.0.0.1:4473/). These addresses work only on the computer running the preview servers.

To try either sample on another device, open the corresponding exported HTML file in a browser.

```sh
node project-template/preview.mjs --export /tmp/Client-View.html --client-view
node project-template/preview.mjs --export /tmp/Vendor-View.html --vendor-view
```

The client example uses the fictional Cedar Ridge project with an accepted quote, a paid invoice and a partial payment. The vendor example follows Northline Millwork across three fictional projects with different scopes, installation dates and payments. Both examples render selected fields to fixed HTML before delivery. They contain no editable project data, admin app, sign-in or connection to the draft store. Project, schedule and document links work without JavaScript. Print / PDF uses the browser print dialog.

## Boundaries

The editable app's Client view and Vendor view simulate portals inside the admin demo. Keep that app and its exports internal. Its browser receives admin data and its Exit preview button returns to admin tools. Documents are samples and decisions are local. Real portal access requires authentication, project and assignment authorization on the server, scoped data projections, storage and audit, plus workbook reconciliation before use. The prototype does not sync workbooks, issue contracts, collect payments, automate schedule dependencies or implement all invoice rules. Accounts, live access management and vendor submissions are deferred.

Run `npm run check:project` to test representative calculation, quote, scheduling, sourcing and invoice cases. The model uses the template's five rates, input quantities at four decimal places, per-component rounding, material waste and pack rounding. The tests do not establish full workbook parity. Verify the workbook independently before operational use.

Icons use Lucide under the included license. The fonts and font licenses are shared with the public site.

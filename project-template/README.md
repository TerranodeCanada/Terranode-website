# Master Project Template | design review

This interactive prototype is part of the Terranode website repository. It uses Terranode's existing photography, display type, sans serif and marks. It sits outside the public build. The fictional Cedar Ridge project is for trying the controls. It makes no calls to Workspace, Drive, Photos, suppliers or clients.

Run `npm ci` and `npm run preview:project` from the repository root with Node 20 or later. Open http://127.0.0.1:4471/. Set PORT to use another isolated set of sample records. The loopback server saves committed edits in the system temporary directory under `terranode-template-review-<port>/demo.json`. A reload recovers committed data until the temporary directory is cleared. Competing edits use a shared revision counter. Fields in an open dialog are committed on Save. Use sample information only.

For a single-file review copy run `node project-template/preview.mjs --export /tmp/Terranode-review.html`. Append `--estimate`, `--quotes`, `--schedule`, `--sourcing` or `--invoices` to start on that page. The invoice export includes a fictional accepted quote, a paid invoice and a partial payment. This embeds the sample, local brand assets and styles. Open it directly in a browser. Changes in this version last until reload. Never distribute a copy with actual project information.

## Walkthrough

1. Use the project switcher to start from a blank project, or open Estimate in the sample.
2. Open Estimate directly at http://127.0.0.1:4471/#estimate. Edit quantities, units, waste, all five rates, markup, sell prices and quote display in the same worksheet. Enter moves down a numeric column and Shift+Enter goes up. A fixed sell price overrides the whole line. Clear it to use markup again. Select a description for measurements, pack size or other details.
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
   - A linked material follows its task's start date. Changing the finish alone leaves that date unchanged. Switching back to Manual date or removing the task keeps its last delivery date. The fresh sample includes linked deliveries. Existing saved records keep their original dates until explicitly linked.
   - Lead time counts calendar days. Zero means same-day ordering. Blank means the order date is unknown. Due now includes outstanding orders due by today and ordered items whose delivery dates have arrived.
6. Open Invoices at http://127.0.0.1:4471/#invoices. Pick a milestone from Schedule or enter a description. Enter a dollar amount before HST, a percentage of the whole quote, or choose Remaining. Edit the due date directly or choose payment terms. The preview updates while you type. Leaving a field saves the private draft locally for that quote revision.
   - Before acceptance, use Open quote to save a revision. A pending revision can be reviewed in Client view. A draft stays out of the client preview. Only the accepted quote can be invoiced.
   - Review & save shows the proposed client copy. Save sample invoice adds a numbered copy to history and the sample client view. Print / PDF includes only the displayed invoice. HST is rounded per invoice using the quote's saved rate. Contract and unbilled amounts are before HST. Paid and outstanding amounts include HST.
   - Open History, select an invoice and choose Record payment. The default covers the balance. Enter a smaller amount to record a partial payment. Payment history lists individual entries. The simulation does not send invoices or move money.
7. Record cumulative costs in Actual costs. An unreported line is excluded from matched variance.

## Boundaries

Client view is a visual simulation inside the admin demo. It does not grant access or protect data from the browser. Documents are samples and decisions are local. Production needs server-side authentication, scoped data projections, storage and audit, plus workbook reconciliation before use. The prototype does not sync workbooks, issue contracts, collect payments, automate schedule dependencies or implement all invoice rules. The Operations Hub, vendor and client accounts and access management are deferred.

Run `npm run check:project` to test representative calculation, quote, scheduling, sourcing and invoice cases. The model uses the template's five rates, input quantities at four decimal places, per-component rounding, material waste and pack rounding. The tests do not establish full workbook parity. Verify the workbook independently before operational use.

Icons use Lucide under the included license. The fonts and font licenses are shared with the public site.

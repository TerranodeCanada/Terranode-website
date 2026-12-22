# Master Project Template | design review

This interactive prototype is part of the Terranode website repository. It uses Terranode's existing photography, display type, sans serif and marks. It sits outside the public build. The fictional Cedar Ridge project is for trying the controls. It makes no calls to Workspace, Drive, Photos, suppliers or clients.

Run `npm ci` and `npm run preview:project` from the repository root with Node 20 or later. Open http://127.0.0.1:4471/. Set PORT to use another isolated set of sample records. The loopback server saves committed edits in the system temporary directory under `terranode-template-review-<port>/demo.json`. A reload recovers committed data until the temporary directory is cleared. Competing edits use a shared revision counter. Fields in an open dialog are committed on Save. Use sample information only.

For a single-file review copy run `node project-template/preview.mjs --export /tmp/Terranode-review.html`. Append `--estimate` or `--quotes` to start on that page. This embeds the sample, local brand assets and styles. Open it directly in a browser. Changes in this version last until reload. Never distribute a copy with actual project information.

## Walkthrough

1. Use the project switcher to start from a blank project, or open Estimate in the sample.
2. Open Estimate directly at http://127.0.0.1:4471/#estimate. Edit quantities, units, waste, all five rates, markup, sell prices and quote display in the same worksheet. Enter moves down a numeric column and Shift+Enter goes up. A fixed sell price overrides the whole line. Clear it to use markup again. Select a description for measurements, pack size or other details.
   - Drag the six dots on a row to move it. Drop on a green category heading to add it at the end, or use the insertion line to place it above or below another item. On desktop you can also drag the item name. Hold near the edge to scroll. Additional categories appear at the bottom while dragging.
   - Click or tap the dots, or focus them and press Enter, to choose any category and position. Escape cancels a drag. Undo restores the previous order, category and filters.
3. Use Client quote to show an item with its price, show the item only, bundle it into the category or exclude it. Setting client quote visibility for a whole category affects only the rows shown by the current filters. Review the client document with Preview quote. Hidden prices and lines still contribute to their group totals. Excluded lines stay in project cost. Select Quote details to open the full proposal. Returning to the same Estimate scope restores filters and scroll position.
   - Open Quotes directly at http://127.0.0.1:4471/#quotes. The client note and validity update the proposal as you type. Leaving each field saves it to the project for both draft scopes. Print / PDF uses just the displayed proposal.
   - Choose Review & save to check the amount and see the change from the last revision in the same scope. Save revision adds a snapshot to the sample client view without sending a message. The previous pending revision of the same scope becomes superseded.
   - Pick a saved copy in Revision history to view the original prices, terms and decision. View as client opens that exact version. Confirm a sample acceptance or decline on a pending version. Acceptance closes any other pending options. Choose Working draft to resume editing.
4. After acceptance, add a progress invoice in Invoices. Preview and save. Select the invoice to record a sample full payment.
5. Edit a schedule bar, check orders in Sourcing and record cumulative costs in Actual costs. An unreported line is excluded from matched variance.

## Boundaries

Client view is a visual simulation inside the admin demo. It does not grant access or protect data from the browser. Documents are samples and decisions are local. Production needs server-side authentication, scoped data projections, storage and audit, plus workbook reconciliation before use. The prototype does not sync workbooks, issue contracts, collect payments, automate schedule dependencies or implement all invoice rules. The Operations Hub, vendor and client accounts and access management are deferred.

Run `npm run check:project` to test representative calculation and quote cases. The model uses the template's five rates, input quantities at four decimal places, per-component rounding, material waste and pack rounding. The tests do not establish full workbook parity. Verify the workbook independently before operational use.

Icons use Lucide under the included license. The fonts and font licenses are shared with the public site.

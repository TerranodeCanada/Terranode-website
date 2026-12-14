# Website and Workspace release

The homepage retains the three full-bleed opening photographs and text overlay. Project details, cards, placement and enquiry references use `site/catalog.json`. Run `node site/render.mjs` after approved catalogue changes, then run the repository checks. Render publishes the committed contents of `dist`.

## Studio

The signed-in editor uses the same views as the local review. Run `node studio/build.mjs` to generate the additive Apps Script file in `preview/.local/transfer/Studio.gs`. An optional local `preview/.local/analytics-report` file holds the Analytics account and property path in the format `a123p456`. The fallback opens Analytics Home. The build runs model and interface checks. Use `--trial` for a separate Drive revision with Hub writes disabled during browser review. Rebuild without this flag before deploying a working version.

The installed owner project supplies its own configuration, authorization, original tools and trigger handlers. Compare against the installed source first. Add the generated module and route the owner-checked `doGet(event)` to `studioOpen_(event)`. Do not include another copy of ReviewDesk.gs when using the generated bundle. Preserve the existing deployment URL and audience. In the editor, `studioVerifyConnection` initializes the private library if needed and verifies that Drive can reopen it. It checks the contact trigger, Form registry and dashboard. It does not install triggers or reconfigure the Hub.

The owner picks images in Chrome or another compatible browser. The browser decodes each file, or reports unsupported formats individually. It creates resized JPEG copies on canvas. Private originals are stored separately from the approved website catalogue and its copies. The Drive library uses immutable revision files and an active pointer. Updates check the revision, use the script lock, and confirm Drive read-back before changing the pointer.

Approving a project stages a private edition when the owner selects **Publish to staging**. The Drive archive contains a public-field catalogue and any approved new derivatives. It excludes CRM records, source notes, private originals and Drive IDs. Release to the public site remains a separate reviewed GitHub commit. The editor does not hold repository credentials. **Restore** in Workspace changes the private edition. To roll back a public release, revert the corresponding GitHub change and verify the connected deployments. For an Apps Script issue, restore the previous version on the same deployment and confirm owner access.

## Intake and reporting

The three public routes use the existing Google Forms. Only Google’s confirmation establishes that a response was accepted. The separate Intake project owns register rows, notifications and recovery. Workspace links client and trade submissions to Contacts. It looks up the source sheet ID and row when displaying an enquiry. The operating registers remain the source for assignment, status, next step and due date.

Analytics is opt-in and excluded from the team gateway. One configuration call generates the page view. A first trusted input on the project enquiry page may produce an enquiry start. There is no browser-side lead conversion. Google dashboard links and the Hub's imported figures have separate statuses. Daily imports require an independently authorized connector.

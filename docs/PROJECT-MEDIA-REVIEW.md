# Project Media repair and release runbook

Review date: 2026-12-03 (America/Toronto). Production remains on its existing deployment until owner review.

## Behavior

Project Media resolves project identity from the Operations Hub Project Register (Project ID, Project Name, Drive Folder ID). A Drive ID and its actual parent hierarchy are checked before opening an upload batch, listing media, or saving a file. Duplicate IDs, missing records, inaccessible folders and ambiguous category folders fail closed. Folder-name matches alone do not authorize uploads. Unregistered folders are listed for owner review. General upload intake is an explicit selection, never a fallback.

The project selector, media listing and Open project folder link use this same mapping. Each queued file captures an immutable batch and destination. Switching projects does not redirect an active upload. Device uploads use 4 MiB chunks and pre-generated Drive file IDs. A durable transfer ledger and Drive status queries let retries resume without duplicating completed files. Completion requires the expected Drive file ID, parent, size and transfer marker. Cancel stops after the current chunk; it does not delete existing saved files.

Google Photos uses the supported Picker API: create a session on the server, open its picker URI in a separate window, poll at the recommended interval, review selected filenames and destination, then import. The server checks session membership, downloads selected media and saves through the same verified Drive path. Tokens, media base URLs and resumable upload URLs never enter browser code. Upload URLs are kept in Script Properties, separate from the metadata ledger.

The existing app remains owner-only, including every RPC. It runs as the Workspace owner. Supporting more users requires a deliberate authentication and per-project authorization design; changing the legacy admins list is not sufficient.

## Quality and limits

Device uploads preserve the exact source bytes. Photos images use the API download parameter; Google may remove location metadata. Videos use the API-provided transcoded download, which is not a promise of original video bytes. Byte ranges are validated before advancing a transfer. If Google cannot serve the file in supported parts, the interface explains that the user must download it and use Upload from device. Apps Script has per-request and execution limits; no whole-file browser base64 buffer is used for device videos.

Refresh does not preserve the in-memory device File handle or upload queue. Saved files remain visible after refresh. The UI warns before leaving with active transfers. The current Retry control resumes within the open page; cross-browser resumable uploads are not implemented.

## Other routing repairs

Expenses now requires explicit financeParent, companyExpenses and receiptReview IDs in TERRANODE_CONFIG. The two receipt destinations must be direct children of financeParent; the finance and Projects folders must share the same company parent. The old global name search could find a production folder from a preview. Expense project choices use verified Project Register mappings.

Creating a project rejects duplicate folder names and refuses to silently register an existing unreviewed folder. Contact Originals rejects duplicate children beneath its configured source parent. Operations resolves a name-only project relationship only when the name is unique; an explicit folder ID takes precedence.

## Configuration

Keep TERRANODE_CONFIG in Script Properties, never in this public repository. Preserve owner, hub, projects, intake, sourceParent, contactSheet, sourceSheet, companySheet, clientResponses, vendorResponses, clientForm and vendorForm. Add the three verified expense IDs above before enabling expense filing. Keep all existing sharing settings.

Create a separate Apps Script copy for review. ReviewSetup.gs is optional setup code for a new copy without production configuration. initializeTerranodeReview creates two test projects and a private Hub. configureTerranodeReviewFinance may be run again only on a verified QA root. It adds isolated receipt folders and reviewMode=true. Review mode skips outbound alerts and rejects Gmail receipt automation. Never run an initializer on the production Hub.

Link only the review Apps Script to a standard Google Cloud project with Google Photos Picker API and Drive API enabled. Configure an internal OAuth application, then authorize the manifest scopes as the owner. Preserve Only myself and Execute as me for the web app. The Photos API requires the photospicker.mediaitems.readonly scope; server requests also need script.external_request. Existing Workspace functions retain their prior Sheets, Drive, email and trigger scopes. Google requires the account owner to accept its API User Data Policy during app configuration.

## Validation

Run npm run check from a complete Git checkout (Node 22). The PR workflow runs site asset/link checks plus Workspace authorization, CRM, OCR, cache and media tests. check-media uses simulated Google services and exercises wrong-parent rejection, project switching, missing/duplicate mappings, cancellation, partial retry, lost final response, Photos selection membership/pagination/expiry and server-only secrets. Simulation does not establish a live Google outcome.

Actual review evidence and private folder IDs are in the separately supplied routing/test report. Two uniquely named device fixtures were saved to test project A: a PNG and a 69,127,432-byte video. Drive parent IDs and SHA-256 values matched their intended batch and original bytes. The video completed after switching the selected page to project B. Photos live import and mobile checks must be recorded as passed only after observation; API activation or HTTP 200 alone is insufficient.

## Apps Script deployment

1. Export live source, manifest, deployment version, Script Properties and trigger list privately. Compare with the proposed change. Do not copy credentials into Git.
2. Confirm every Project Register folder ID and the three expense IDs against Drive parents. Keep commercial candidates disabled until the owner approves individual records.
3. Complete review tests and owner review of the preview. Production publishing is a separate step.
4. In the existing production script project, replace only the reviewed source files and manifest. Configure and authorize Photos on its own standard Cloud project. Preserve existing Hub/configuration and triggers. Do not run setupTerranode, initializeTerranodeReview or install duplicate timers.
5. Manage deployments > edit the existing web deployment > select a new version. Keep its deployment URL, execute-as owner and Only myself audience. The website Team Login link then needs no replacement.
6. Smoke-test a verified project and inspect actual saved Drive parents. Confirm ordinary accounts remain denied. Review Apps Script executions without printing credentials or signed URLs.

### Apps Script rollback

Edit the same deployment back to the captured pre-release version (the inspected production baseline was version 35). This restores code without moving/deleting Drive files or changing sharing. Restore only configuration keys changed for this release from the private backup. Preserve the transfer ledger and existing uploaded files for diagnosis. Do not reset the Hub or rerun setup. Cloud API enablement can remain in place; do not revoke unrelated grants as part of routine rollback.

## Render deployment and rollback

The repository serves dist directly as a static site; Apps Script is a separate runtime. Both inspected Render services track main, auto-deploy, have an empty build command and publish dist. The baseline commit was 810754478fa6e1db010bf387794490113e591d6f. No production Render configuration was changed for this review.

Create a branch preview if website changes are needed, using the same publish directory and the review app URL only in that preview. Do not replace the production Team Login destination with the review copy. The authenticated Apps Script review URL itself is the working backend preview.

After approval, merge the reviewed PR and confirm both Render deployments use the intended commit. If the public site regresses, roll the affected service back to its recorded pre-release successful deployment, or revert the reviewed Git commit and redeploy. Auto-deploy must be considered before choosing a manual rollback: a subsequent main push can redeploy. Apps Script rollback is independent; rolling back Render does not change its backend version. Keep the public domain and sharing settings unchanged.

## Official references

- https://developers.google.com/photos/picker/guides/get-started-picker
- https://developers.google.com/photos/picker/guides/media-items
- https://developers.google.com/photos/picker/reference/rest/v1/sessions
- https://developers.google.com/drive/api/guides/manage-uploads
- https://developers.google.com/apps-script/guides/services/quotas
- https://render.com/docs/deploys
- https://render.com/docs/rollbacks

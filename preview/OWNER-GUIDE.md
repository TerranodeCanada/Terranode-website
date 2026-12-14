# Terranode preview guide

Open the website at [127.0.0.1:4326](http://127.0.0.1:4326/) and the [private Workspace](http://127.0.0.1:4326/workspace) in Chrome on this Mac. The Workspace review session stays open in the Chrome profile used for the walkthrough. If your session expires, the local code is in `preview/.local/review-code.txt`.

## Upload and publish photos

1. In **Today**, choose **Add photos** and select a project. Upload from your camera roll or select several files. Failed files have their own **Retry** button.
2. In **Photos**, choose a cover, write alt text and a caption, and fill in the source and credit. Confirm permission for public use. The desktop and phone crop controls show separate focal points. Use **Move earlier** and **Move later** to set the gallery order.
3. In **Publishing**, open **Preview draft**. Review the project page, homepage placement and portfolio. Mark the draft ready, approve that version for staging and select **Publish to staging**. The public preview tab will show the approved content after a refresh.
4. Under **Staging releases**, choose **Restore** to bring back a previous preview. Use **Undo last edit** for changes to a draft.

## Follow up on an enquiry

Start on an example project and choose **Discuss a similar space** to carry the project name into the form. Use an `example.test` email. The receipt confirms that the sample was stored. In Workspace, open the record, choose an owner and add a status, next action, due date or internal note. **Operations** shows the recorded response, sync status and captured alert. **Recover** routes a pending response. Replaying a response keeps the original contact and one alert.

The record named **Google Forms QA** came from the restricted Google Forms test. The form and its response sheet remain in the owner’s Drive, and the form is closed. The Ops preview supports manual import of that test source.

## Read the dashboard

**Marketing & Insights** shows starts, confirmed responses and synced records for 7, 30 and 90 days. Reporting connection status appears alongside the preview counts. Search Console and GA4 require owner setup before their reports can show measured activity.

The preview server uses Node and the image converter on this Mac. From the checkout, run `node preview/server.mjs` to reopen a stopped preview. The existing data and access code are saved in `preview/.local`.

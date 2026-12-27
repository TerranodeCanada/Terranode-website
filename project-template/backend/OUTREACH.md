# Private Business Development

Open **Operating Hub → Business Development → Gmail** with the enrolled Workspace owner. The private staging workspace is ready for review. Production uses [separate switches](LAUNCH.md#private-release-controls), starts with Gmail off and requires a new owner authorization. An invitation-mail connection cannot read replies.

## First production connection

At the approved release, sign in with the company account, choose **Connect Gmail** in Business Development and check the connection. Under **Link conversation**, enter the studio name and paste its conversation link from the outreach tracker or its Gmail thread ID. The tracker link ends in `#all/` and the thread ID. Leave the original draft ID empty for reply tracking alone. If you choose to provide a draft ID, the server checks that the draft belongs to this exact conversation before linking it.

Only linked conversations are checked. A Gmail reply does not award work, modify a quote, invite a client or change the activity of another project. Production copies use the label `TN COPY`. Sending stays disabled. The Gmail connection and conversation records are separate in each environment.

## Daily use

- Look for **Connected** and the number of checked conversations. Select a studio name to open its original thread in the signed-in company mailbox.
- Use **Open draft** to inspect plain text. **Cancel** makes no change. **Save private copy** creates a separate Gmail draft labelled TN STAGING in staging or TN COPY in production with no recipients or attachments. **Edit copy** works only on the version created here. The original and its PDF stay unchanged.
- When a copy changes in Gmail, the Hub refuses to replace it. If Gmail does not acknowledge a write, stop and compare the mailbox with the record before retrying. A hold is intentional. Check the draft ID, version, recipient fields and practice marker before resolving it.
- Use **Opportunities** for proposals. The imported proposal has a client and a project already. Record an award only with evidence. Awarding that proposal reuses its project and queues a working Master Sheet. Check the original workbook before entering any amount.
- Never use an imported contact as evidence of permission to contact them. Opening a record grants no portal access.

## Authorization and reply tracking

Business Development has a separate encrypted authorization with the [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) `gmail.readonly` and `gmail.compose`. Google includes sending capability in the second scope. The Business Development transport exposes only thread metadata reads, linked draft reads, and the creation and update of its own private copies. The operational invitation sender remains separate. Avoid putting OAuth responses, drafts, personal data or album URLs in tickets, logs or source control.

A background task checks up to ten due thread IDs every 25 seconds. Each request checks the current owner grant. The task never searches the entire inbox, loads new message bodies, or marks messages read. A linked conversation is eligible again after five minutes. A later incoming message after a sent item is a reply candidate. Drafts, spam, trash, self messages and known automatic responses do not count. Review the thread before any follow-up. This is a status indicator. An independently composed email on a different Gmail thread is outside the list.

Use **Check connection** to verify renewal without sending anything. **Disconnect** removes the Business Development grant from the current environment and stops new checks. It leaves the invitation grant, source tracker, Gmail messages and saved copies in place. Confirm the Google identity again when prompted. Owner recovery clears saved grants.

## Which records to update

| Record | Where to work | How to handle a conflict |
| --- | --- | --- |
| Contact, inquiry, client, project, invoice, portal access | Operating Hub | Match by record ID. Keep ambiguous contacts separate. Linking a proposal never invites anyone. |
| Relationships, proposal stage, follow-up and holds | Business Development | Confirm decisions individually. A tracker edit cannot approve a message or establish delivery. |
| Research and original contact links | Outreach tracker | The Hub reads these references. Resolve missing or conflicting links before matching records. |
| Mail, recipients and attachments | Gmail | Leave originals unchanged. Use the Hub only for its own recipient-free staging copies. |
| Project files and estimates | Project folder and its working Master Sheet | Check the project ID and pending changes before editing. The original template and Operations Hub workbook are references. |

## Records and rollback

The one-time handover preserved the two demo projects and their assignments, removed the separate fictional referral from active lists, and retained an audit trail and a private recovery snapshot. The import route was retired after verification. The original outreach tracker stays read-only. The practice tracker and related files are under Operations System → Backups. Do not edit the retired tracker to update a working record.

Database migrations 015 and 016 are additive. Use the existing staging service and its verified private database. Run `npm run check:operations` and `npm run check:project`. Verify the project folder, original links and workbook after deployment. For a code rollback, disconnect this integration and redeploy the previous verified revision on the private service. A code rollback does not restore deleted data. For record recovery, inspect the snapshot on an isolated database with mail and filing disabled, compare revisions and restore only the affected records. Retain the live audit history.

## Verification

The linked-thread check completed for all 125 matched original drafts in December 2026. They were all unsent. The live check opened and cancelled a single draft in the editor. Automated tests cover synthetic replies and automatic messages, stale versions, recipient exclusion, role isolation, duplicate submissions, workbook creation and lost acknowledgements. An actual incoming reply and a live draft write remain unverified.

# Private Business Development

Open **Dashboard → Interactions** with the Workspace owner account. Staging and production use [separate switches](LAUNCH.md#private-release-controls), mail grants and records. The invitation-mail connection cannot read replies.

## Start the day

1. Open **Today**. **Needs reply** shows waiting inquiries, project chat and matched Gmail conversations, oldest first. **Follow up** shows due commitments. **Recent** shows the last recorded exchange by person, including calls, meetings and logged emails. Internal notes and drafts never count as contact. Click the channel to open the source directly, or select the name for details. On a phone, **List** returns to the queue.
2. Search **Interactions** by name, email or project. Select a profile for the latest exchanges. **All**, **Gmail** and **Hub** filter the timeline. Select an email to open the conversation in **Gmail** or the synced message in **Apple Mail**. Choose **Remember in this browser** for one-click opening. Change it under **Gmail → Open email links in**. If the message is unavailable, use Gmail or copy the subject into your mail app’s search. The Hub stays read-only.
3. Use **Snooze** for the next weekday in Toronto. Find scheduled work in **Later**. Use **Mark handled** after answering. When logging activity from a due item, tick the completion box to close that same item in one save. Find handled items in **Done**. These actions do not send email or mark Gmail messages as read.
4. For a web inquiry, **Link inquiry** reuses the original client. Check their contact preference before following up.
5. Choose **Record referral** when another studio introduced the paying client. Each opportunity keeps its own buyer, scope, budget and project. **Pipeline at a glance** separates active and awarded budgets, flags unknown amounts and groups referrals by the actual source record.

The Hub uses the saved external email address for Gmail and explicit relationship, client and project IDs for Hub activity. People sharing a mailbox can see the same exchanges in owner profile history. Today skips automatic matching for ambiguous addresses. Check opt-outs and delivery notices in Gmail and use **Do not contact** where appropriate.

### Where the reminders come from

- **Gmail → Link relationship** connects an already tracked conversation to a free relationship by explicit selection. Check the original thread before matching. **Unlink conversation** removes that manual association and keeps the Gmail entry. Tracker links stay locked.
- One verified direct outbound message on a matched or linked conversation starts one reminder after the chosen number of weekdays. Change the interval in **Follow-ups**. Weekends are excluded. The interval applies to calculated reminders, including pending ones. A manual date takes precedence. A reply, another send, a hold, a failed check or a disconnected mailbox stops automatic follow-up suggestions. No email is scheduled.
- The private activity log stores each review decision against the version seen by the owner. The queue is rebuilt from current records when opened and refreshed while visible. A changed version cannot be cleared by an older tab. Historical entries stay in Activity.
- Migration `018.sql` adds three derived fields to `business_threads` and an activity index. Deploy using the existing migration command. Earlier builds can ignore these fields. To roll back the interface, redeploy the last known good build and retain the history.

## Connection and history

- Under **More → Gmail**, connect the company account and use **Check connection**. Once connected, **Today → Client email** shows seven days in Toronto time. Choose a day to see up to three latest exchanges. Select the name for history or **Gmail** to open the thread. Use **Interactions** for older messages.
- Roughly every three minutes the owner service looks for the past 30 days of mail matching saved primary addresses on clients and contacts. Linked client and contact records with the same email count as one. No domain or name matching. Manual assignments take priority. Copied or group recipients do not get sales reminders. Treat **Needs reply** as a review list based on who wrote last, since message bodies are never read.
- The matching index lives in memory. It rebuilds on restart, reconciles missing messages and rechecks saved addresses at read time. The first run loads up to 90 new headers per pass. A failed scan or over 5,000 candidate messages pauses automatic suggestions and flags the check. No partial scan replaces a complete one. Disconnecting clears the index. This release has no migration. For rollback, redeploy the preceding private build.
- The timeline opens on demand. It requests up to 12 messages per page, in batches of three. Only headers, labels, timestamps and message identifiers are requested. It excludes unsent drafts, spam, trash, login codes, automatic Hub notices and recognized automated replies. Personal replies on notification threads can still appear. Counts reflect the emails loaded on screen. **Load older emails** continues the search.
- Recent requests share an in-memory result for up to five minutes. **Refresh** can recheck after 30 seconds. A change of email or mailbox connection invalidates the previous cursor. Email history is not copied into the database. A disconnected mailbox leaves Hub activity available.
- The Hub shows up to 50 recorded team events and 60 recent inquiries or chat threads with up to 60 related messages. Open a linked entry for details. Times use Toronto local time.
- Use **Opportunities** for proposals. The imported proposal has a client and a project already. Record an award only with evidence. Awarding that proposal reuses its project and queues a working Master Sheet. Check the original workbook before entering any amount.
- Never use an imported contact as evidence of permission to contact them. Opening a record grants no portal access.

## Authorization and reply tracking

New Business Development connections request the [Gmail read-only scope](https://developers.google.com/workspace/gmail/api/auth/scopes) alongside identity. Previously saved authorizations may still include compose permission until replaced. The integration uses only Gmail GET requests. Invitation and notification delivery remain separate. Never paste tokens, personal data or private Gmail links into logs or tickets.

The background task checks up to ten due linked threads every 25 seconds. Threads with only drafts are eligible every six hours. Sent conversations remain eligible every five minutes. A reply, hold or delivery issue can change a reminder. Opening a profile does not update a project or send anything.

Use **Check connection** to verify renewal without sending anything. **Disconnect** removes the Business Development grant from the current environment and stops new checks. It leaves the invitation grant, source tracker, Gmail messages and saved copies in place. Confirm the Google identity again when prompted. Owner recovery clears saved grants.

## Which records to update

| Record | Where to work | How to handle a conflict |
| --- | --- | --- |
| Contact, inquiry, client, project, invoice, portal access | Operating Hub | Match by record ID. Keep ambiguous contacts separate. Linking a proposal never invites anyone. |
| Relationships, proposal stage, follow-up and holds | Business Development | Confirm decisions individually. A tracker edit cannot approve a message or establish delivery. |
| Research and original contact links | Outreach tracker | The Hub reads these references. Resolve missing or conflicting links before matching records. |
| Mail, recipients and attachments | Gmail | Use the original conversation. The Hub cannot save drafts or send outreach. |
| Project files and estimates | Project folder and its working Master Sheet | Check the project ID and pending changes before editing. The original template and Operations Hub workbook are references. |

## Records and rollback

The one-time handover preserved the two demo projects and their assignments, removed the separate fictional referral from active lists, and retained an audit trail and a private recovery snapshot. The import route was retired after verification. The original outreach tracker stays read-only. The practice tracker and related files are under Operations System → Backups. Do not edit the retired tracker to update a working record.

Database migrations 015 and 016 are additive. Use the existing staging service and its verified private database. Run `npm run check:operations` and `npm run check:project`. Verify the project folder, original links and workbook after deployment. For a code rollback, disconnect this integration and redeploy the previous verified revision on the private service. A code rollback does not restore deleted data. For record recovery, inspect the snapshot on an isolated database with mail and filing disabled, compare revisions and restore only the affected records. Retain the live audit history.

## Verification

Run the backend tests and `node scripts/check-business-interactions.mjs` with local test browser dependencies. They use synthetic data to check metadata filtering, exact address checks, cursor isolation, disconnected states, browser navigation and small screens. On a release, open a controlled profile and confirm its history without writing to Gmail.

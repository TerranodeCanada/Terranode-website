import {ownerIdle,ownerBinding} from './auth.mjs';
import {one,rows,audit} from './database.mjs';
import {actor,now,ownerFresh,requireThat} from './rules.mjs';

// Explicit display vocabulary. Raw actor IDs, resource values, cookie hashes
// and the contents of a session or a pending login never leave the server.
const events=new Map([
  ['login',['signin','Signed in','Google Workspace and passkey verified']],
  ['owner.google.signin',['signin','Signed in','Google Workspace verified']],
  ['logout',['signin','Signed out','An owner session ended']],
  ['owner.signin.denied',['signin','Passkey check failed','No new session was opened']],
  ['owner.sessions.ended',['signin','Other sessions signed out','The requesting browser stayed signed in']],
  ['owner.enrolled',['recovery','Passkey registered','First owner passkey verified']],
  ['owner.recovery.requested',['recovery','Recovery requested','A browser requested a replacement passkey']],
  ['owner.recovery.cancelled',['recovery','Recovery cancelled','The current passkey was verified']],
  ['owner.recovery.denied',['recovery','Replacement check failed','The existing passkey was kept']],
  ['owner.recovered',['recovery','Passkey replaced','Previous owner sessions ended']],
  ['draft',['changes','Workspace saved']],
  ['quotes',['changes','Quote issued']],
  ['change.approve',['changes','Contract change approved']],
  ['proposal.copy',['changes','Private quote link created']],
  ['proposal.disable',['changes','Private quote link disabled']],
  ['proposal.email',['changes','Quote email requested']],
  ['invoice.create',['changes','Invoice created']],
  ['billing.update',['changes','Invoice billing details updated','Applies to future invoices']],
  ['payment.record',['changes','Payment recorded']],
  ['project.archive',['changes','Project archived']],
  ['project.reopen',['changes','Project reopened']],
  ['assignment.change',['changes','Project assignment changed']],
  ['access.address-changed',['changes','Portal email changed']],
  ['grant.end',['changes','Project access ended']],
  ['drive.connect',['changes','Automatic Drive filing enabled','Private app-managed folders']],
  ['business.connect',['changes','Business Development connected','Linked Gmail replies and private copies']],
  ['business.disconnect',['changes','Business Development disconnected','Automatic Gmail checks stopped']],
  ['business.reauthorize',['changes','Business Development approval needed','Reconnect Gmail in staging']],
  ['staging.prepare',['changes','Staging prepared','Project archive and outreach links imported']],
  ['gmail.connect',['changes','Gmail connected','Send-only access']],
  ['gmail.disconnect',['changes','Gmail disconnected','Saved send permission removed']],
  ['gmail.reauthorize',['changes','Gmail approval needed','Connect again to resume sending']],
  ['drive.reauthorize',['changes','Drive approval needed','Automatic filing paused']],
  ['drive.disconnect',['changes','Google Drive disconnected','Automatic filing paused']],
  ['access.invite',['changes','Portal invitation created']],
  ['mail.test.sent',['changes','Test email sent','Gmail accepted the owner test']],
  ['mail.test.failed',['changes','Test email failed','Gmail declined the test']],
  ['mail.test.unknown',['changes','Test email unconfirmed','Check Sent in Gmail before trying again']],
  ['mail.invite.sent',['changes','Invitation email sent','Gmail accepted the invitation']],
  ['mail.invite.failed',['changes','Invitation email failed','Gmail declined the invitation']],
  ['mail.invite.unknown',['changes','Invitation email unconfirmed','Check Sent in Gmail before sending again']],
  ['access.grant',['changes','Project permissions saved']],
  ['access.remove',['changes','Project access removed']],
  ['access.suspend',['changes','Portal access suspended']],
  ['access.resume',['changes','Portal access resumed']],
  ['access.revoke',['changes','Portal access revoked']],
  ['access.resend',['changes','Invitation renewed']],
  ['access.cancel',['changes','Invitation cancelled']]
]);

// Browser families are hints for recognition, never authentication evidence.
const families=['Edge','Opera','Firefox','Chrome','Safari'];
export function browserFamily(agent=''){
  const index=[/Edg(e|A|iOS)?\//,/OPR\//,/Firefox\/|FxiOS\//,/Chrome\/|CriOS\//,/Safari\//]
    .findIndex(pattern=>pattern.test(agent));
  return families[index]||null;
}

const activeOwner=`audience='owner' AND principal->>'issuer'=$1 AND principal->>'subject'=$2
  AND principal->>'googleClient'=$3 AND COALESCE(principal->>'enrollmentId',principal->>'passkey')=$4 AND principal->>'email'=$5
  AND principal->>'audience'='owner' AND expires>$6 AND last_seen>$7`;
const sessionArgs=(p,time,current)=>[p.issuer,p.subject,p.googleClient,ownerBinding(p),p.email,time,time-ownerIdle,current];

export async function endOtherSessions(tx,p,current){
  ownerFresh(p);
  const result=await one(tx,`WITH ended AS (DELETE FROM sessions WHERE ${activeOwner} AND digest<>$8 RETURNING 1)
    SELECT count(*)::int AS ended FROM ended`,sessionArgs(p,now(),current));
  if(result.ended)await audit(tx,actor(p),'owner.sessions.ended','owner',0);
  return result;
}

const pageSize=24;
const areas=new Map([['client','Clients'],['vendor','Vendors'],['projects','Projects'],['entries','Forms']]);
export async function activity(tx,p,current,params){
  const filter=params.get('filter')??'all',days=params.get('days')??'0',before=params.get('before');
  requireThat(['all','signin','recovery','changes'].includes(filter)&&['0','1','7','30'].includes(days)&&
    (before===null||/^[1-9]\d{0,18}$/.test(before)&&BigInt(before)<=9223372036854775807n),400,'Check the activity filters.');
  const asOf=now();
  const actions=[...events].filter(([,event])=>filter==='all'||filter===event[0]).map(([action])=>action);
  const records=await rows(tx,`SELECT id,at,action,revision,resource FROM audit WHERE actor=$1 AND action=ANY($2::text[])
    AND ($3::bigint IS NULL OR id<$3) AND ($4::int=0 OR at>=now()-$4::int*interval '24 hours')
    ORDER BY id DESC LIMIT $5`,[actor(p),actions,before,Number(days),pageSize+1]);
  const items=records.slice(0,pageSize).map(({at,action,revision,resource})=>{
    const [group,title,detail]=events.get(action);
    const changed=action==='draft'?resource.split(',').map(key=>areas.get(key)).filter(Boolean):[];
    const summary=changed.length?changed.join(', ')+' · Revision '+revision:'Workspace revision '+revision;
    return {at,group,title,detail:detail||summary,failed:action.endsWith('.denied')};
  });
  const page={items,next:records.length>pageSize?String(records[pageSize-1].id):null};
  if(before)return page;
  const sessions=await rows(tx,`SELECT digest=$8 AS current_session,principal->>'browser' AS browser,
    principal->>'authTime' AS started,last_seen FROM sessions WHERE ${activeOwner}
    ORDER BY current_session DESC,last_seen DESC`,sessionArgs(p,asOf,current));
  const key=await one(tx,'SELECT enrolled_at FROM owner_passkey WHERE id=1 AND subject=$1 AND credential_id=$2',[p.subject,ownerBinding(p)]);
  requireThat(key,401,'Please sign in again.');
  const recovery=await one(tx,`SELECT count(*)::int AS pending,max(expires) AS until FROM logins
    WHERE flow->>'step'='recover' AND flow->>'subject'=$1 AND flow->>'clientId'=$2
    AND flow->>'keyId'=$3 AND expires>$4`,[p.subject,p.googleClient,ownerBinding(p),asOf]);
  return {...page,asOf,enrolled:key.enrolled_at,pending:recovery.pending,until:recovery.until?Number(recovery.until):null,
    sessions:sessions.map(row=>({current:row.current_session,started:Number(row.started),seen:Number(row.last_seen),
      browser:families.includes(row.browser)?row.browser:null}))};
}

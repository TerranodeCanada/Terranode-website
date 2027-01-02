import {portfolio} from './portfolio-catalog.mjs';
import {readFile} from 'node:fs/promises';
import {deckIds} from './outreach-files.mjs';
import {businessMail} from './business-mail.mjs';
import {signatureImages} from './letter.mjs';
import {profileEvents} from './interactions.mjs';
import {readCRM,changeCRM,contactHistory} from './outreach.mjs';
import {productionFeatures} from './release.mjs';
import {dashboardPath} from './team-routes.mjs';
import {stageOrigin} from './drive-workspace.mjs';
import {createServer} from 'node:http';
import {hash,Problem,requireThat,now} from './rules.mjs';
import {session,logout,signIn,cookie,cookieName,flowFor,destination} from './auth.mjs';
import {loadWorkspace,one,ownerRevision} from './database.mjs';
import {ownerChange,portal,decision} from './operations.mjs';
import {manageQuote,openQuote,viewed} from './quote-links.mjs';
import {ownerEmail} from '../access-data.mjs';
import {activity,browserFamily,endOtherSessions} from './security.mjs';
import {portalPasskeys} from './portal-auth.mjs';
import {memberSignIn} from './member-signin.mjs';
import {invitationMail} from './invitation-mail.mjs';
import {driveFiling} from './drive.mjs';
import {folderLink} from './drive-files.mjs';
import {enquiryDestination,driveDestination,businessDestination} from './owner-return.mjs';
import {pilotMailbox,inPilot} from './project-chat.mjs';
import {websiteAction,ownerWebsite} from './website-intake.mjs';

const editorPaths=new Set(['/admin','/admin.js','/admin/revision','/draft','/admin/quotes','/admin/billing']);
const signInPaths=new Set(['/','/login','/login.js','/auth/start','/auth/logout','/auth/callback/owner']);
const googleSteps=new Set(['/auth/start','/auth/google','/auth/options','/auth/passkey','/auth/prepare','/auth/recover']);
const googlePages=new Set(['/login','/login/passkey','/login/setup']);
const portalSteps=new Set(['/auth/portal/options','/auth/portal/passkey']);
const memberSteps=new Set(['/auth/portal/google/start','/auth/portal/google',
  '/auth/portal/email/start','/auth/portal/email/verify']);
const mailReads=new Set(['/admin/mail','/admin/mail.js','/admin/mail/status']);
const mailWrites=new Set(['/admin/mail/connect','/admin/mail/disconnect','/admin/mail/test','/admin/mail/check']);
const driveReads=new Set(['/admin/drive','/admin/drive.js','/admin/drive/status','/admin/drive/folder','/admin/drive/callback']);
const driveWrites=new Set(['/admin/drive/connect','/admin/drive/disconnect','/admin/drive/sync']);

async function bodyOf(req){
  const chunks=[];
  let size=0;
  const limit=req.url==='/draft'?4_000_000:req.url.startsWith('/auth/')?65_536:500_000;
  for await(const chunk of req){
    size+=chunk.length;
    requireThat(size<=limit,413,'This change is too large.');
    chunks.push(chunk);
  }
  try{
    const body=JSON.parse(Buffer.concat(chunks).toString());
    requireThat(body&&typeof body==='object'&&!Array.isArray(body));
    return body;
  }catch{throw new Problem(400,'Invalid request.')}
}

export function service({origin,db,auth,pages,adminOnly=false,portals=false,driveEnv={},intake=null,
  production=false,controlled=false,healthHosts=[]}){
  const secure=origin.startsWith('https://');
  const host=new URL(origin).host;
  if(production&&(!adminOnly||origin!=='https://portal.terranode.ca'||auth&&!auth.google))
    throw Error('Invalid production administration configuration.');
  if(adminOnly&&(!secure||auth!==null&&!auth?.owner))throw Error('Invalid owner sign-in configuration.');
  if(!adminOnly&&(!auth||auth.google))throw Error('Invalid sign-in configuration.');
  if(portals&&(!adminOnly||!auth?.google||!pages.scripts?.portalLogin))throw Error('Invalid staging portal configuration.');
  const portalAuth=portals?portalPasskeys(db,origin,production):null;
  const live=productionFeatures(origin,driveEnv,production,portals,controlled);
  const business=production?live.business:!!(auth?.local||portals&&origin===stageOrigin&&driveEnv.OPERATIONS_MODE==='admin-staging');
  const decks=deckIds(driveEnv.BUSINESS_DECK_IDS);
  const inbox=business&&portals&&(!production||live.mail)?businessMail(db,auth,origin,driveEnv):null;
  const pilot=portals&&!production&&driveEnv.OPERATIONS_MODE==='admin-staging'?pilotMailbox:null;
  const mail=portals?invitationMail(db,auth,origin,driveEnv,production):null;
  const memberAuth=portals?memberSignIn(db,origin,mail,driveEnv.GOOGLE_PORTAL_CLIENT_ID):null;
  // Each environment uses distinct app-owned folders and opaque keys.
  const drive=portals?driveFiling(db,auth,origin,driveEnv,production,live.sheets):null;
  if(secure===!!auth?.local||!secure&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))
    throw Error('The local identity chooser can only run on loopback with an isolated database.');
  // A pending check holds no database connection. A short timeout also covers
  // edits on a different instance, expiry and changes outside the access panel.
  const pending=new Set();
  let accessRevision=0;
  const ownerWatch=Symbol('owner');
  let decisionRevision=0;
  function waitForChange(res,person){
    if(res.destroyed)return;
    const check={person,finish};
    const timer=setTimeout(finish,8000);
    function finish(){
      clearTimeout(timer);
      pending.delete(check);
      res.off('close',finish);
      if(!res.destroyed)res.writeHead(204).end();
    }
    pending.add(check);
    res.once('close',finish);
  }
  let minute=-1,starts=0,portalMinute=-1,portalStarts=0;
  const server=createServer(async(req,res)=>{
    const {method,headers}=req;
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`);
    if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
    const reply=(code,body,type='application/json')=>{
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});
      res.end(type==='application/json'?JSON.stringify(body):body);
    };
    const redirect=path=>{res.writeHead(303,{Location:path});res.end()};
    const googleSignInHeaders=()=>{
      res.setHeader('Cross-Origin-Opener-Policy','same-origin-allow-popups');
      res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
      res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'self' https://accounts.google.com/gsi/client; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`);
    };
    const digest=key=>{
      const prefix=cookieName(secure,key)+'=';
      return hash(headers.cookie?.split(/; */).find(c=>c.startsWith(prefix))?.slice(prefix.length)||'');
    };
    const setCookie=(key,value,age)=>res.appendHeader('Set-Cookie',cookie(secure,key,value,age));
    const establish=async(principal,flow)=>{
      const s=await db.transaction(tx=>signIn(tx,principal,flow,digest(principal.audience)));
      setCookie(principal.audience,s.secret,s.age);
      return s.path;
    };
    async function resume(audience,role){
      const key=digest(audience);
      if(key===hash(''))return null;
      try{
        return await db.transaction(async tx=>{
          const p=await session(tx,key,audience,false);
          if(audience==='owner')return await auth.accepts(tx,p)?'/admin':null;
          if(!portalAuth.accepts(p)||role&&role!==p.kind)return null;
          const current=await one(tx,`SELECT a.id FROM accounts a WHERE a.issuer=$2 AND a.subject=$3
            AND a.email=$4 AND a.kind=$5 AND a.state='active' AND a.until_day>=$1
            AND EXISTS(SELECT 1 FROM grants g WHERE g.account=a.id AND
              (g.last_day='' OR g.last_day>=$1))`,
            [new Date().toLocaleDateString('sv-SE',{timeZone:'America/Toronto'}),p.issuer,p.subject,p.email,p.kind]);
          return current?'/'+p.kind:null;
        });
      }catch(err){
        if(err instanceof Problem&&err.status===401)return null;
        throw err;
      }
    }
    let mailCallback=false,businessCallback=false;
    try{
      // Render changes the health probe Host once a custom domain is verified.
      // Alternate hosts are accepted for this side-effect-free path only.
      if(method==='GET'&&req.url==='/health'&&(headers.host===host||healthHosts.includes(headers.host))){
        const ready=await db.transaction(tx=>one(tx,'SELECT revision FROM workspace WHERE id=1'));
        requireThat(ready,503,'Workspace unavailable.');
        return reply(200,{ready:true});
      }
      requireThat(headers.host===host&&req.url.startsWith('/')&&!req.url.startsWith('//'),403);
      const url=new URL(req.url,origin);
      requireThat(url.origin===origin,403);
      const path=url.pathname;
      const get=method==='GET',post=method==='POST';
      // This is the only response the public masthead may read. Use the same
      // checks and precedence as /login, without extending either idle timer.
      if(get&&portals&&req.url==='/api/navigation'){
        res.setHeader('Vary','Origin');
        const site=headers.origin;
        if(site&&site!==origin){
          requireThat(production&&['https://terranode.ca','https://www.terranode.ca'].includes(site),403);
          res.setHeader('Access-Control-Allow-Origin',site);
          res.setHeader('Access-Control-Allow-Credentials','true');
        }else requireThat(site===origin||headers['sec-fetch-site']==='same-origin',403);
        const target=await resume('owner')||await resume('portal');
        return reply(200,{workspace:target==='/admin'?'team':target==='/client'?'client':target==='/vendor'?'vendor':null});
      }
      // Only exact, fingerprinted brand resources bypass authentication.
      // Never map URL segments to files, scripts, or private project media.
      const asset=pages.assets?.get(req.url);
      if(asset&&(get||method==='HEAD')){
        res.setHeader('Cache-Control','public, max-age=31536000, immutable');
        res.writeHead(200,{'Content-Type':asset.type,'Content-Length':asset.bytes.length});
        return res.end(get?asset.bytes:undefined);
      }
      if(get&&portals&&path==='/privacy'){
        res.setHeader('Cache-Control','public, max-age=300');
        res.setHeader('X-Robots-Tag','index, follow');
        return reply(200,pages.privacy,'text/html');
      }
      const member=path.match(/^\/api\/(client|vendor)(?:\/([a-zA-Z0-9_-]{1,100}))?$/);
      const navigation=get&&destination.test(path);
      const portalPage=navigation&&path!=='/admin';
      const mailRoute=portals&&(get&&mailReads.has(path)||post&&mailWrites.has(path));
      businessCallback=!!inbox&&get&&path==='/admin/drive/callback'&&url.searchParams.get('state')?.startsWith('business.');
      mailCallback=portals&&get&&path==='/admin/drive/callback'&&url.searchParams.get('state')?.startsWith('gmail.');
      const trialRoute=!production&&driveEnv.OPERATIONS_MODE==='admin-staging'&&post&&path==='/admin/drive/rehearsal';
      const masterRoute=live.sheets&&post&&path==='/admin/drive/master';
      const driveRoute=!!drive&&(get&&driveReads.has(path)||post&&driveWrites.has(path)||trialRoute||masterRoute);
      const security=adminOnly&&auth?.google&&(
        get&&['/admin/security','/admin/security/activity'].includes(path)||
        post&&path==='/admin/security/end-others');
      if(!get)requireThat((post||method==='PUT')&&headers.origin===origin&&
        headers['content-type']==='application/json'&&(!headers['sec-fetch-site']||headers['sec-fetch-site']==='same-origin'),403);
      const artwork=business&&get&&path.match(/^\/admin\/outreach\/(\w+)\.png$/);
      const card=artwork&&signatureImages.has(artwork[1])&&artwork;
      const cover=business&&get&&path.startsWith('/admin/outreach/cover/')&&portfolio.find(c=>path==='/admin/outreach/cover/'+c.path);
      const outreach=business&&(get&&(card||cover||path==='/admin/outreach'||path==='/admin/outreach.js')||post&&path==='/admin/outreach');
      const websiteOwner=!!intake&&['/admin/enquiries','/admin/enquiries.js'].includes(path);
      if(intake){
        if(get&&path==='/connect')return reply(200,pages.website,'text/html');
        if(get&&path==='/connect.js')return reply(200,pages.scripts.website,'text/javascript');
        if(post&&path==='/api/enquiry'){
          const ctx={chatEnabled:live.chat,pilot,production,mail:intake.mail||mail,digest,setCookie,staging:adminOnly&&(!production||controlled),origin,db,portalAuth,local:!!auth?.local};
          const input=await bodyOf(req);
          const data=await db.transaction(tx=>websiteAction(tx,input,ctx));
          if(data.invalid)return reply(403,{error:'Check your code and try again.'});
          if(ctx.deliver)data.delivery=await ctx.deliver();
          if(ctx.changed){
            drive?.schedule();decisionRevision++;
            for(const check of pending)if(check.person===ownerWatch)check.finish();
          }
          return reply(200,data);
        }
      }
      const proposals=portals||!!auth?.local;
      const managing=proposals&&post&&path==='/admin/quote-links';
      const viewing=proposals&&post&&path==='/api/quote-view';
      if(proposals){
        if(get&&path==='/proposal')return reply(200,pages.proposal,'text/html');
        if(get&&path==='/proposal.js')return reply(200,pages.scripts.proposal,'text/javascript');
        if(post&&path==='/api/proposal'){
          const body=await bodyOf(req);
          const ctx={mail,digest,setCookie,portalAuth};
          const data=await db.transaction(tx=>openQuote(tx,body,ctx));
          if(data.invalid)return reply(403,{error:'Check your code and try again.'});
          if(ctx.deliver)data.delivery=await ctx.deliver();
          return reply(200,data);
        }
      }
      if(adminOnly){
        const loginPage=get&&auth?.google&&(path==='/login'||portals&&path==='/portal/login');
        // An ordinary entry can resume an existing session. A "next" link
        // (including an explicit owner re-check) must go through sign-in.
        const role=loginPage&&/^\?role=(team|client|vendor)$/.exec(url.search)?.[1];
        if(loginPage&&(!url.search||role)){
          const audiences=role==='team'||!portals?['owner']:
            role||path==='/portal/login'?['portal']:['owner','portal'];
          for(const audience of audiences){
            const target=await resume(audience,role);
            if(target)return redirect(target==='/admin'&&business&&portals?dashboardPath:target);
          }
        }
        if(portals){
          if(get&&path==='/auth/portal/config')return reply(200,{google:memberAuth.configured});
          if(get&&path==='/invite'){
            googleSignInHeaders();
            return reply(200,pages.invite,'text/html');
          }
          if(loginPage&&url.searchParams.has('quote')){
            googleSignInHeaders();
            return reply(200,pages.portalLogin,'text/html');
          }
          if(get&&path==='/portal-login.js')return reply(200,pages.scripts.portalLogin,'text/javascript');
          if(post&&portalSteps.has(path)){
            const current=Math.floor(now()/60);
            if(current!==portalMinute){portalMinute=current;portalStarts=0}
            requireThat(++portalStarts<=120,429,'Too many attempts. Try again in a minute.');
            return reply(200,await portalAuth.step(path,await bodyOf(req),digest,setCookie));
          }
          if(post&&memberSteps.has(path)){
            const current=Math.floor(now()/60);
            if(current!==portalMinute){portalMinute=current;portalStarts=0}
            requireThat(++portalStarts<=120,429,'Too many attempts. Try again in a minute.');
            return reply(200,await memberAuth.step(path,await bodyOf(req),digest,setCookie));
          }
        }
        // Both entry URLs serve one screen. The owner and invited roles use
        // separate Google clients but share the same narrow sign-in policy.
        if(loginPage){
          googleSignInHeaders();
          return reply(200,pages.google['/login'],'text/html');
        }
        if(auth?.google&&get&&googlePages.has(path)){
          // A bookmark or an old sign-in tab must not open key management.
          if(path==='/login/passkey'&&!await auth.passkeyPending(digest))return redirect('/login?role=team');
          return reply(200,pages.google[path],'text/html');
        }
        if(auth?.google&&post&&googleSteps.has(path)){
          const current=Math.floor(now()/60);
          if(current!==minute){minute=current;starts=0}
          requireThat(++starts<=180,429,'Too many attempts. Try again in a minute.');
          const body=await bodyOf(req);
          // Switching from a portal link to Team does not reload /login.
          // Reuse the same session check without changing its expiry or freshness.
          if(path==='/auth/start'&&body.next==='/admin'&&body.resume===true&&!body.invite&&!body.managePasskey){
            const target=await resume('owner');
            if(target)return reply(200,{url:target});
          }
          return reply(200,await auth.step(path,body,digest,setCookie,browserFamily(headers['user-agent'])));
        }
        requireThat(!auth?.google||path!=='/auth/callback/owner',404,'Page unavailable.');
        const portalRoute=portals&&(managing||viewing||portalPage||get&&(path==='/portal.js'||member)||
          post&&(path==='/admin/access'||path==='/api/decision'));
        requireThat(editorPaths.has(path)||signInPaths.has(path)||security||portalRoute||mailRoute||driveRoute||businessCallback||mailCallback||outreach||websiteOwner,404,'Page unavailable.');
        if(!auth){
          if(get&&['/','/admin','/login'].includes(path))return reply(403,pages.locked,'text/html');
          throw new Problem(403,'Administration is locked.');
        }
        if(get&&path==='/')return redirect('/admin');
      }
      if(get&&['/','/login','/invite'].includes(path))return reply(200,pages.login,'text/html');
      if(get&&path==='/login.js')return reply(200,pages.scripts.login,'text/javascript');
      if(post&&path==='/auth/start'){
        const current=Math.floor(now()/60);
        if(current!==minute){minute=current;starts=0}
        requireThat(++starts<=90,429,'Too many attempts. Try again in a minute.');
        const body=await bodyOf(req);
        const flow=flowFor(body);
        requireThat(!adminOnly||flow.audience==='owner',403);
        if(auth.local)return reply(200,{url:await establish(auth.local(flow,body),flow)});
        const start=await auth.begin(flow);
        setCookie('flow-'+flow.audience,start.secret,600);
        return reply(200,{url:start.url});
      }
      const callback=path.match(/^\/auth\/callback\/(owner|portal)$/);
      if(get&&callback&&secure){
        const audience=callback[1],key='flow-'+audience;
        setCookie(key,'',0);
        try{
          const {principal,flow}=await auth.finish(url,digest(key),audience);
          return redirect(await establish(principal,flow));
        }catch{return redirect('/login?failed=1&next='+(audience==='owner'?'/admin':'/client'))}
      }
      if(post&&path==='/auth/logout'){
        const {audience}=await bodyOf(req);
        requireThat(['owner','portal'].includes(audience));
        requireThat(!adminOnly||portals||audience==='owner',403);
        await db.transaction(tx=>logout(tx,digest(audience),audience));
        setCookie(audience,'',0);
        if(proposals&&audience==='portal')setCookie('proposal','',0);
        return reply(200,{ok:true});
      }
      const owner=managing||editorPaths.has(path)||path==='/admin/access'||security||mailRoute||driveRoute||businessCallback||mailCallback||outreach||websiteOwner;
      const audience=owner?'owner':'portal';
      const page=owner?'admin':'portal';
      const script=get&&path==='/'+page+'.js';
      requireThat(owner||viewing||navigation||script||member||path==='/api/decision',404,'Page unavailable.');
      if(outreach)requireThat(!headers['x-tn-files'],400,'File uploads are unavailable.');
      const body=get?null:await bodyOf(req);
      const revisionCheck=get&&path==='/admin/revision';
      const watching=get&&url.searchParams.has('watch')&&(member||revisionCheck||path==='/draft');
      const observed=revisionCheck?decisionRevision:accessRevision;
      const since=revisionCheck&&url.searchParams.has('since')?Number(url.searchParams.get('since')):null;
      let deliver,ownerChanged=false;
      const result=await db.transaction(async tx=>{
        const principal=await session(tx,digest(audience),audience,!((websiteOwner||outreach)&&body?.poll===true)&&!watching&&!revisionCheck&&path!=='/admin/drive/status'&&path!=='/admin/mail/status');
        if(adminOnly&&!owner){
          requireThat(portalAuth?.accepts(principal),401,'Please sign in again.');
          if(portalPage)requireThat(path.split('/')[1]===principal.kind,401);
          if(member||viewing||path==='/api/decision')requireThat(principal.kind===(member?.[1]||'client'),403);
        }else if(adminOnly)requireThat(auth.google?await auth.accepts(tx,principal):
          principal.audience==='owner'&&principal.email===ownerEmail&&principal.issuer===auth.owner.issuer&&
          principal.subject===auth.owner.subject,401,'Please sign in again.');
        if(navigation||script)return;
        if(managing){
          const ctx={mail,origin};
          const data=await manageQuote(tx,principal,body,ctx);
          deliver=ctx.deliver;
          return data;
        }
        if(viewing)return viewed(tx,principal,body);
        if(owner){
          if(businessCallback||mailCallback)return principal;
          if(outreach){
            if(get)return;
            if(body.action==='history')return contactHistory(tx,principal,body.id,body.before);
            if(body.action==='interactions')return profileEvents(tx,principal,body);
            if(body.action==='read'){
              const data=await readCRM(tx,principal,production,!!drive?.autoMasters,decks,inbox);
              // Keep imported drafts and the offline practice tracker out of the browser.
              data.leads=data.leads.map(({draft,history,signature,version,approval,gmail,...row})=>({
                ...row,stage:row.stage==='Draft for review'?'Researched':row.stage,
                action:row.action==='Review Gmail draft'?'Review relationship':row.action,
                gmail:gmail?{link:gmail.link}:undefined
              }));
              // The browser only needs a stable link marker until the first exchange.
              if(data.inbox)data.inbox.rows=data.inbox.rows.map(t=>
                t.last_event==='Draft only'&&!t.issue&&!t.held?{id:t.id,last_event:t.last_event}:t);
              const revision=hash(JSON.stringify(data));
              return body.poll&&body.known===revision?{unchanged:true}:{...data,revisionTag:revision};
            }
            requireThat(!body.poll&&typeof body.action==='string'&&
              !['edit','verify','approve','hold','revise','simulate'].includes(body.action),400);
            if(body.action.startsWith('mail.')){requireThat(inbox,403);return principal}
            const changed=await changeCRM(tx,principal,body,{production,autoMasters:!!drive?.autoMasters,inbox});
            ownerChanged=!!changed.hub;
            return changed;
          }
          if(websiteOwner){
            if(get)return;
            requireThat(post&&path==='/admin/enquiries',405);
            const ctx={chatEnabled:live.chat,pilot,mail:intake.mail||mail,origin,db,production,controlled};
            const data=await ownerWebsite(tx,principal,body,ctx);
            deliver=ctx.deliver;
            ownerChanged=!!ctx.changed;
            return data;
          }
          if(driveRoute){
            if(path==='/admin/drive/folder'){
              const project=url.searchParams.get('project'),person=url.searchParams.get('person');
              const link=await folderLink(tx,project,person,production);
              // Only the team can follow this route. A missing client folder
              // falls back to the same project, never another client or job.
              if(!link&&pilot&&person&&url.searchParams.get('fallback')==='project')
                return folderLink(tx,project,null,production);
              return link;
            }
            return principal;
          }
          if(mailRoute){
            if(post&&path!=='/admin/mail/test')requireThat(Object.keys(body).length===0);
            if(path==='/admin/mail/connect'||path==='/admin/mail/check')return principal;
            if(path==='/admin/mail/disconnect')await mail.disconnect(tx,principal);
            if(path==='/admin/mail/test')deliver=await mail.prepare(tx,principal);
            return mail.status(tx,principal);
          }
          if(security){
            if(post)return endOtherSessions(tx,principal,digest('owner'));
            if(path==='/admin/security/activity')return activity(tx,principal,digest('owner'),url.searchParams);
            return auth.security(tx,principal);
          }
          if(revisionCheck){
            requireThat(since===null||Number.isSafeInteger(since)&&since>=0);
            return ownerRevision(tx,since);
          }
          if(get&&path==='/draft')return loadWorkspace(tx,false);
          requireThat(method==='PUT'&&path==='/draft'||post&&['/admin/access','/admin/quotes','/admin/billing'].includes(path),405);
          const changed=await ownerChange(tx,principal,path.split('/').at(-1),body,drive?.autoMasters);
          if(path==='/draft')await drive?.capturePracticeBilling?.(tx);
          if(path==='/admin/access'&&body.delivery==='email'){
            requireThat(mail,403,'Invitation email is unavailable.');
            deliver=await mail.prepare(tx,principal,changed,body);
          }
          return changed;
        }
        if(get&&member){
          const view=await portal(tx,principal,member[1],member[2]);
          if(member[1]==='client'&&(live.chat||inPilot({production,pilot},principal.email)))
            for(const row of view.rows)row.chat=true;
          return view;
        }
        if(post&&path==='/api/decision')return decision(tx,principal,body);
        throw new Problem(405,'Action unavailable.');
      });
      if(businessCallback){
        await inbox.finish(digest('owner'),url);
        return redirect('/admin/outreach#Gmail');
      }
      if(outreach&&post&&body.action.startsWith('mail.'))
        return reply(200,await inbox.handle(result,digest('owner'),body));
      if(mailCallback){
        await mail.finish(digest('owner'),url);
        return redirect('/admin/mail');
      }
      if(mailRoute&&path==='/admin/mail/connect')return reply(200,await mail.begin(digest('owner')));
      if(mailRoute&&path==='/admin/mail/check')return reply(200,await mail.check(result));
      if(driveRoute){
        if(path==='/admin/drive')return reply(200,pages.drive,'text/html');
        if(path==='/admin/drive.js')return reply(200,pages.scripts.drive,'text/javascript');
        if(path==='/admin/drive/folder')return redirect(result||'/admin/drive?pending');
        if(path==='/admin/drive/callback'){
          await drive.handle(path,digest('owner'),result,url);
          return redirect('/admin/drive');
        }
        if(trialRoute||masterRoute){
          const state=await drive.handle(path,digest('owner'),result,url,body);
          accessRevision++;decisionRevision++;
          for(const check of pending)check.finish();
          return reply(200,state);
        }
        if(post)requireThat(Object.keys(body).length===0);
        return reply(200,await drive.handle(path,digest('owner'),result));
      }
      // Enqueue only committed edits. No Drive outage can roll back a Hub save.
      if(method==='PUT'&&path==='/draft'||post&&['/admin/access','/admin/quotes','/api/decision'].includes(path))drive?.schedule();
      if(outreach&&post&&!['read','history','interactions','saveView','removeView','log','plan','clearPlan'].includes(body.action))drive?.schedule();
      if(ownerChanged){
        decisionRevision++;
        for(const check of pending)if(check.person===ownerWatch)check.finish();
      }
      if(post&&path==='/admin/quotes'){
        accessRevision++;
        for(const check of pending)if(check.person!==ownerWatch)check.finish();
      }
      if(post&&path==='/admin/access'){
        // Notify only after commit. A concurrent check must not miss the change.
        accessRevision++;
        for(const check of pending)if(check.person===body.id)check.finish();
      }
      if(post&&path==='/api/decision'){
        decisionRevision++;
        for(const check of pending)if(check.person===ownerWatch)check.finish();
      }
      if(revisionCheck&&watching&&result.revision===since){
        if(observed===decisionRevision)return waitForChange(res,ownerWatch);
        return res.writeHead(204).end();
      }
      if(get&&member){
        const {rows,person}=result;
        const tag=hash(JSON.stringify(rows));
        if(headers['x-portal-view']!==tag)return reply(200,{rows,tag});
        // An empty response only tells a waiting client to check again.
        if(watching&&observed===accessRevision)return waitForChange(res,person);
        return res.writeHead(204).end();
      }
      if(deliver)result.delivery=await deliver();
      if(card){
        const bytes=signatureImages.get(card[1]);
        res.writeHead(200,{'Content-Type':'image/png','Content-Length':bytes.length});
        return res.end(bytes);
      }
      if(cover){
        const bytes=await readFile(new URL('../../dist/'+cover.photo,import.meta.url));
        res.writeHead(200,{'Content-Type':cover.photo.endsWith('.jpg')?'image/jpeg':'image/webp','Content-Length':bytes.length});
        return res.end(bytes);
      }
      if(outreach&&get)return path.endsWith('.js')?reply(200,pages.scripts.outreach,'text/javascript'):reply(200,pages.outreach,'text/html');
      if(websiteOwner&&get)return path.endsWith('.js')?reply(200,pages.scripts.websiteAdmin,'text/javascript'):reply(200,pages.websiteAdmin,'text/html');
      if(path==='/admin/mail')return reply(200,pages.mail,'text/html');
      if(path==='/admin/mail.js')return reply(200,pages.scripts.mail,'text/javascript');
      if(navigation)return reply(200,pages[page],'text/html');
      if(script)return reply(200,pages.scripts[page],'text/javascript');
      return reply(200,result);
    }catch(err){
      // Strip the code and state on all callback outcomes. Never reflect or
      // log an authorization server response, even on a late or denied grant.
      if(portals&&method==='GET'&&req.url.split('?')[0]==='/admin/drive/callback')
        return redirect(businessCallback?'/admin/outreach?authorization=failed#Gmail':mailCallback?'/admin/mail?authorization=failed':'/admin/drive?authorization=failed');
      if(err instanceof Problem){
        if(err.status===401&&method==='GET'){
          const {pathname:path,searchParams}=new URL(req.url,origin);
          if(business&&businessDestination(req.url))return redirect('/login?role=team&next='+encodeURIComponent(req.url));
          if(intake&&path==='/admin/enquiries')return redirect('/login?next='+encodeURIComponent(enquiryDestination(searchParams.get('request'),searchParams.get('project'))));
          if(portals&&path==='/admin/mail')return redirect('/login?next=%2Fadmin%2Fmail');
          if(portals&&path==='/admin/drive')return redirect('/login?next=%2Fadmin%2Fdrive');
          if(portals&&path==='/admin/drive/folder')return redirect('/login?next=%2Fadmin');
          if(portals&&driveDestination(req.url))return redirect('/login?next='+encodeURIComponent(req.url));
          if(destination.test(path))return redirect((portals&&path!=='/admin'?'/portal':'')+'/login?next='+encodeURIComponent(path));
        }
        return reply(err.status,{error:err.message});
      }
      if(err.code==='23505')return reply(409,{error:'This record already exists. Reload and review it.'});
      console.error('Workspace request failed',err.code||err.name);
      return reply(500,{error:'Unable to complete this request.'});
    }
  });
  if(inbox){
    server.once('listening',inbox.start);
    server.once('close',inbox.close);
  }
  if(mail)server.once('listening',mail.start);
  if(drive){
    server.once('listening',drive.start);
    server.once('close',drive.close);
  }
  server.requestTimeout=15000;
  return server;
}

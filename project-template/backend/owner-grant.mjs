import {productionFeatures} from './release.mjs';
import {hkdfSync,randomUUID} from 'node:crypto';
import {CompactEncrypt,compactDecrypt} from 'jose';
import * as oidc from 'openid-client';
import {ownerEmail} from '../access-data.mjs';
import {session,ownerBinding} from './auth.mjs';
import {one,audit} from './database.mjs';
import {actor,hash,now,ownerFresh,Problem,requireThat} from './rules.mjs';

const issuer='https://accounts.google.com';
const validToken=s=>typeof s==='string'&&/^[!-~]{20,8192}$/.test(s);
export const recordGrant=async(tx,p,service,action)=>audit(tx,actor(p),action,service,
  (await one(tx,'SELECT revision FROM workspace WHERE id=1')).revision);

// Both integrations use the pre-registered server-side OAuth client. State
// selects the flow, but authorization still requires a one-use DB challenge
// bound to this browser, the verified owner, PKCE and the requested scope.
export function offlineGrant(db,auth,origin,env,service){
  if(!['drive','gmail','business'].includes(service))throw Error('Unknown Google integration');
  const business=service==='business',mail=service!=='drive';
  if(business&&!(env.OPERATIONS_MODE==='admin-staging'&&origin==='https://terranode-admin-staging-rgsi.onrender.com')&&
    !productionFeatures(origin,env,true,true).mail)return null;
  const environment=env.OPERATIONS_MODE==='admin-production'?'production':'staging';
  const table=business?'business_grant':mail?'gmail_grant':'drive_grant';
  const scopesNeeded=(business?['gmail.readonly']:[mail?'gmail.send':'drive.file']).map(s=>'https://www.googleapis.com/auth/'+s);
  const scope=scopesNeeded.join(' ');
  const allowed=new Set([...scopesNeeded,'openid','email','https://www.googleapis.com/auth/userinfo.email']);
  const retry=mail?'Google could not renew Gmail access. Try again later.':'Google could not renew Drive access. Filing will retry automatically.';
  const reconnect=business?'Reconnect Business Development.':mail?'Connect Gmail again to send email.':'Confirm your Google account again to resume filing.';
  const flowKey=id=>hash(service+':'+id);
  const record=(tx,p)=>recordGrant(tx,p,service,service+'.connect');
  function verifyTokens(tokens,subject,initial){
    const scopes=new Set((tokens.scope||'').split(' ').filter(Boolean));
    // A refresh response may omit scope only if the grant is unchanged.
    requireThat((!initial&&tokens.scope===undefined||scopesNeeded.every(s=>scopes.has(s))&&[...scopes].every(s=>allowed.has(s)||
        // Saved legacy refresh tokens may still report the former consent.
        !initial&&business&&s==='https://www.googleapis.com/auth/gmail.compose'))&&
      validToken(tokens.access_token)&&tokens.token_type?.toLowerCase()==='bearer'&&
      Number.isInteger(tokens.expires_in)&&tokens.expires_in>90&&
      (!initial&&tokens.refresh_token===undefined||validToken(tokens.refresh_token)),401,reconnect);
    const claims=tokens.claims();
    if(initial||claims)requireThat(claims?.sub===subject&&claims.hd==='terranode.ca'&&
      claims.email===ownerEmail&&claims.email_verified===true,401,reconnect);
  }

  const {GOOGLE_DRIVE_CLIENT_ID:clientId,GOOGLE_DRIVE_CLIENT_SECRET:secret,
    DRIVE_ENCRYPTION_KEY:key,GOOGLE_OWNER_CLIENT_ID:ownerClient}=env;
  if(!clientId&&!secret&&!key)return null;
  if(!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)||clientId===ownerClient||
    clientId.split('-')[0]!==ownerClient?.split('-')[0]||!validToken(secret)||!validToken(key)||key.length<32||
    secret===key||new URL(origin).protocol!=='https:')throw Error('Invalid '+environment+' Google connection configuration.');
  const client=new oidc.Configuration({issuer,authorization_endpoint:issuer+'/o/oauth2/v2/auth',
    token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',
    userinfo_endpoint:'https://openidconnect.googleapis.com/v1/userinfo',
    id_token_signing_alg_values_supported:['RS256']},clientId,secret);
  oidc.enableNonRepudiationChecks(client);
  client.timeout=10;
  // Keep the registered URL and the original Drive v1 derivation unchanged.
  const redirect=origin+'/admin/drive/callback';
  // Bind every encrypted credential to this deployment and enrollment. An
  // unrelated client, restored owner key or different instance cannot use it.
  const derive=(p,version)=>Buffer.from(hkdfSync('sha256',key,version,
    JSON.stringify([service+'-v1',origin,clientId,ownerClient,p.subject,ownerBinding(p)]),32));
  const seal=(p,version,value)=>new CompactEncrypt(Buffer.from(value))
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).encrypt(derive(p,version));

  async function authorize(tx,id){
    const p=await session(tx,id,'owner',false);
    requireThat(await auth.accepts(tx,p)&&p.googleClient===ownerClient,403);
    ownerFresh(p);
    return p;
  }
  async function start(id){
    const state=(mail?service+'.':'')+oidc.randomState(),nonce=oidc.randomNonce(),verifier=oidc.randomPKCECodeVerifier();
    await db.transaction(async tx=>{
      const p=await authorize(tx,id);
      const flow={step:service,clientId:ownerClient,offlineClient:clientId,subject:p.subject,state,nonce,verifier};
      await tx.query(`INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)
        ON CONFLICT(digest) DO UPDATE SET flow=excluded.flow,expires=excluded.expires`,
        [flowKey(id),JSON.stringify(flow),now()+300]);
    });
    const url=oidc.buildAuthorizationUrl(client,{scope:'openid email '+scope,redirect_uri:redirect,
      access_type:'offline',prompt:'consent',include_granted_scopes:'false',response_type:'code',
      login_hint:ownerEmail,hd:'terranode.ca',state,nonce,code_challenge_method:'S256',
      code_challenge:await oidc.calculatePKCECodeChallenge(verifier)});
    return {url:url.href};
  }
  async function finish(id,url){
    const state=url.searchParams.get('state');
    requireThat(!!state&&url.searchParams.getAll('state').length===1&&url.origin+url.pathname===redirect,403);
    const entry=await db.transaction(async tx=>{
      const p=await authorize(tx,id);
      // Claim exactly once before calling Google. A disconnect, new flow or
      // recovery during the exchange also cancels the final database write.
      const row=await one(tx,`UPDATE logins SET flow=jsonb_set(flow,'{step}',to_jsonb($5::text))
        WHERE digest=$1 AND expires>$2 AND flow->>'step'=$4 AND flow->>'state'=$3 RETURNING flow`,
        [flowKey(id),now(),state,service,service+'-exchange']);
      const f=row?.flow;
      requireThat(f&&f.subject===p.subject&&f.clientId===ownerClient&&f.offlineClient===clientId,403);
      return f;
    });
    const tokens=await oidc.authorizationCodeGrant(client,url,{
      pkceCodeVerifier:entry.verifier,expectedState:entry.state,expectedNonce:entry.nonce,idTokenExpected:true
    });
    verifyTokens(tokens,entry.subject,true);
    const version=randomUUID();
    await db.transaction(async tx=>{
      const p=await authorize(tx,id);
      requireThat(p.subject===entry.subject&&await one(tx,`DELETE FROM logins WHERE digest=$1
        AND expires>$2 AND flow->>'step'=$4 AND flow->>'state'=$3 RETURNING 1`,
        [flowKey(id),now(),state,service+'-exchange']),403);
      await tx.query(`INSERT INTO ${table}(id,version,sealed) VALUES(1,$1,$2)
        ON CONFLICT(id) DO UPDATE SET version=$1,sealed=$2,connected_at=now(),renewed_at=NULL`,
        [version,await seal(p,version,tokens.refresh_token)]);
      await record(tx,p);
    });
    return version;
  }
  async function renew(grant,locked){
    let refresh;
    try{
      const result=await compactDecrypt(grant.sealed,derive(grant,grant.version),
        {keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM']});
      refresh=Buffer.from(result.plaintext).toString();
    }catch{throw new Problem(412,mail?'Gmail credentials are locked. Check the '+environment+' key or reconnect Gmail.':'Drive credentials are locked. Check the '+environment+' key or reconnect Drive.')}
    let tokens;
    try{
      tokens=await oidc.refreshTokenGrant(client,refresh);
      verifyTokens(tokens,grant.subject,false);
      const identity=await oidc.fetchUserInfo(client,tokens.access_token,grant.subject);
      requireThat(identity.email===ownerEmail&&identity.email_verified===true&&identity.hd==='terranode.ca',401,reconnect);
    }catch(err){
      if(err instanceof Problem)throw err;
      if(err.error==='invalid_grant'||err.error==='invalid_scope'||err.code==='OAUTH_JSON_ATTRIBUTE_COMPARISON_FAILED')
        throw new Problem(401,reconnect);
      if(err.error==='invalid_client')throw new Problem(412,'Check the '+environment+' Google client settings.');
      throw new Problem(503,retry);
    }
    const sealed=tokens.refresh_token?await seal(grant,grant.version,tokens.refresh_token):grant.sealed;
    const save=tx=>one(tx,`UPDATE ${table} SET sealed=$1,renewed_at=now()
      WHERE version=$2 AND sealed=$3 RETURNING id`,[sealed,grant.version,grant.sealed]);
    const saved=await (locked?save(locked):db.transaction(save));
    requireThat(saved,409,'Google connection changed. Check again.');
    grant.sealed=sealed;
    return {version:grant.version,token:tokens.access_token,expires:now()+Math.min(3600,tokens.expires_in)-90};
  }
  return {start,finish,renew};
}

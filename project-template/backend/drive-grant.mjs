import {hkdfSync,randomUUID} from 'node:crypto';
import {CompactEncrypt,compactDecrypt} from 'jose';
import * as oidc from 'openid-client';
import {ownerEmail} from '../access-data.mjs';
import {session} from './auth.mjs';
import {one,audit} from './database.mjs';
import {actor,hash,now,ownerFresh,Problem,requireThat} from './rules.mjs';

const issuer='https://accounts.google.com';
const drive='https://www.googleapis.com/auth/drive.file';
const allowed=new Set([drive,'openid','email','https://www.googleapis.com/auth/userinfo.email']);
const retry='Google could not renew Drive access. Filing will retry automatically.';
const reconnect='Confirm your Google account again to resume filing.';
const flowKey=id=>hash('drive:'+id);
const validToken=s=>typeof s==='string'&&/^[!-~]{20,8192}$/.test(s);
export const recordDrive=async(tx,p,action)=>audit(tx,actor(p),action,'drive',
  (await one(tx,'SELECT revision FROM workspace WHERE id=1')).revision);

function verifyTokens(tokens,subject,initial){
  const scopes=new Set((tokens.scope||'').split(' ').filter(Boolean));
  // A refresh response may omit scope only if the grant is unchanged.
  requireThat((!initial&&tokens.scope===undefined||scopes.has(drive)&&[...scopes].every(s=>allowed.has(s)))&&
    validToken(tokens.access_token)&&tokens.token_type.toLowerCase()==='bearer'&&
    Number.isInteger(tokens.expires_in)&&tokens.expires_in>90&&
    (!initial&&tokens.refresh_token===undefined||validToken(tokens.refresh_token)),401,reconnect);
  const claims=tokens.claims();
  if(initial||claims)requireThat(claims?.sub===subject&&claims.hd==='terranode.ca'&&
    claims.email===ownerEmail&&claims.email_verified===true,401,reconnect);
}

export function driveGrant(db,auth,origin,env){
  const {GOOGLE_DRIVE_CLIENT_ID:clientId,GOOGLE_DRIVE_CLIENT_SECRET:secret,
    DRIVE_ENCRYPTION_KEY:key,GOOGLE_OWNER_CLIENT_ID:ownerClient}=env;
  if(!clientId&&!secret&&!key)return null;
  if(!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)||clientId===ownerClient||
    clientId.split('-')[0]!==ownerClient?.split('-')[0]||!validToken(secret)||!validToken(key)||key.length<32||
    secret===key||new URL(origin).protocol!=='https:')throw Error('Invalid staging Drive configuration.');
  const client=new oidc.Configuration({issuer,authorization_endpoint:issuer+'/o/oauth2/v2/auth',
    token_endpoint:'https://oauth2.googleapis.com/token',jwks_uri:'https://www.googleapis.com/oauth2/v3/certs',
    userinfo_endpoint:'https://openidconnect.googleapis.com/v1/userinfo',
    id_token_signing_alg_values_supported:['RS256']},clientId,secret);
  oidc.enableNonRepudiationChecks(client);
  client.timeout=10;
  const redirect=origin+'/admin/drive/callback';
  // Bind every encrypted credential to this deployment and enrollment. An
  // unrelated client, restored owner key or different instance cannot use it.
  const derive=(p,version)=>Buffer.from(hkdfSync('sha256',key,version,
    JSON.stringify(['drive-v1',origin,clientId,ownerClient,p.subject,p.passkey]),32));
  const seal=(p,version,value)=>new CompactEncrypt(Buffer.from(value))
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).encrypt(derive(p,version));

  async function authorize(tx,id){
    const p=await session(tx,id,'owner',false);
    requireThat(await auth.accepts(tx,p)&&p.googleClient===ownerClient,403);
    ownerFresh(p);
    return p;
  }
  async function start(id){
    const state=oidc.randomState(),nonce=oidc.randomNonce(),verifier=oidc.randomPKCECodeVerifier();
    await db.transaction(async tx=>{
      const p=await authorize(tx,id);
      const flow={step:'drive',clientId:ownerClient,driveClient:clientId,subject:p.subject,state,nonce,verifier};
      await tx.query(`INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)
        ON CONFLICT(digest) DO UPDATE SET flow=excluded.flow,expires=excluded.expires`,
        [flowKey(id),JSON.stringify(flow),now()+300]);
    });
    const url=oidc.buildAuthorizationUrl(client,{scope:'openid email '+drive,redirect_uri:redirect,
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
      const row=await one(tx,`UPDATE logins SET flow=jsonb_set(flow,'{step}','"drive-exchange"')
        WHERE digest=$1 AND expires>$2 AND flow->>'step'='drive' AND flow->>'state'=$3 RETURNING flow`,
        [flowKey(id),now(),state]);
      const f=row?.flow;
      requireThat(f&&f.subject===p.subject&&f.clientId===ownerClient&&f.driveClient===clientId,403);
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
        AND expires>$2 AND flow->>'step'='drive-exchange' AND flow->>'state'=$3 RETURNING 1`,
        [flowKey(id),now(),state]),403);
      await tx.query(`INSERT INTO drive_grant(id,version,sealed) VALUES(1,$1,$2)
        ON CONFLICT(id) DO UPDATE SET version=$1,sealed=$2,connected_at=now(),renewed_at=NULL`,
        [version,await seal(p,version,tokens.refresh_token)]);
      await recordDrive(tx,p,'drive.connect');
    });
    // Prove renewal on the first sync. No access token is persisted.
  }
  async function renew(grant){
    let refresh;
    try{
      const result=await compactDecrypt(grant.sealed,derive(grant,grant.version),
        {keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM']});
      refresh=Buffer.from(result.plaintext).toString();
    }catch{throw new Problem(412,'Drive credentials are locked. Check the staging key or reconnect Drive.')}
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
      if(err.error==='invalid_client')throw new Problem(412,'Check the staging Google Drive client settings.');
      throw new Problem(503,retry);
    }
    const sealed=tokens.refresh_token?await seal(grant,grant.version,tokens.refresh_token):grant.sealed;
    const saved=await db.transaction(tx=>one(tx,`UPDATE drive_grant SET sealed=$1,renewed_at=now()
      WHERE version=$2 AND sealed=$3 RETURNING id`,[sealed,grant.version,grant.sealed]));
    requireThat(saved,409,'Drive connection changed. Check again.');
    grant.sealed=sealed;
    return {version:grant.version,token:tokens.access_token,expires:now()+Math.min(3600,tokens.expires_in)-90};
  }
  return {start,finish,renew};
}

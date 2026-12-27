import * as oidc from 'openid-client';
import {one} from './database.mjs';
import {hash,token,now,requireThat,forbidden} from './rules.mjs';
import {verifiedPrincipal} from './auth.mjs';
import {googleOwner} from './google-owner.mjs';

export async function authentication(db,origin,env,adminOnly=false){
  const ownerKeys=['OWNER_OIDC_ISSUER','OWNER_OIDC_ID','OWNER_OIDC_SECRET','OWNER_SUBJECT'];
  if(env.GOOGLE_OWNER_CLIENT_ID||env.OWNER_ENROLLMENT||env.OWNER_RECOVERY){
    if(!adminOnly||ownerKeys.some(key=>env[key]))throw Error('Choose one owner identity provider for staging.');
    return googleOwner(db,origin,env);
  }
  if(adminOnly&&ownerKeys.every(key=>!env[key]))return null;
  const apps={};
  for(const audience of adminOnly?['owner']:['owner','portal']){
    const prefix=audience.toUpperCase()+'_OIDC_';
    const issuer=env[prefix+'ISSUER'],id=env[prefix+'ID'],secret=env[prefix+'SECRET'];
    if(!issuer||!id||!secret||new URL(issuer).protocol!=='https:'||!env.OWNER_SUBJECT)
      throw Error('Missing identity provider configuration for '+audience);
    if(id===apps.owner?.id)throw Error('Configure separate owner and portal clients.');
    const config=await oidc.discovery(new URL(issuer),id,secret);
    if(config.serverMetadata().issuer!==issuer)throw Error('Unexpected identity provider.');
    if(audience==='owner'){
      if(!config.serverMetadata().jwks_uri?.startsWith('https://'))throw Error('Missing owner signing keys endpoint.');
      oidc.enableNonRepudiationChecks(config);
    }
    apps[audience]={config,id,issuer,ownerSubject:env.OWNER_SUBJECT};
  }
  return {
    owner:{issuer:apps.owner.issuer,subject:apps.owner.ownerSubject},
    async begin(flow){
      const {audience}=flow;
      const verifier=oidc.randomPKCECodeVerifier(),nonce=oidc.randomNonce(),state=oidc.randomState();
      const params={scope:'openid email',response_type:'code',state,nonce,
        redirect_uri:origin+'/auth/callback/'+audience,
        code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256'};
      if(audience==='owner')Object.assign(params,{max_age:'300',prompt:'login'});
      if(flow.invite)params.prompt='select_account';
      const secret=token();
      await db.transaction(async tx=>{
        await tx.query('DELETE FROM logins WHERE expires<=$1',[now()]);
        await tx.query('INSERT INTO logins(digest,flow,expires) VALUES($1,$2,$3)',
          [hash(secret),JSON.stringify({...flow,verifier,nonce,state}),now()+600]);
      });
      return {secret,url:oidc.buildAuthorizationUrl(apps[audience].config,params).href};
    },
    async finish(url,digest,audience){
      const row=await db.transaction(tx=>one(tx,'DELETE FROM logins WHERE digest=$1 AND expires>$2 RETURNING flow',[digest,now()]));
      const flow=row?.flow;
      requireThat(flow&&flow.audience===audience&&flow.state===url.searchParams.get('state'),403,forbidden);
      const app=apps[audience];
      const result=await oidc.authorizationCodeGrant(app.config,url,{
        pkceCodeVerifier:flow.verifier,expectedState:flow.state,expectedNonce:flow.nonce,
        ...(audience==='owner'?{maxAge:300}:{})
      });
      return {flow,principal:verifiedPrincipal(result.claims(),audience,app)};
    }
  };
}

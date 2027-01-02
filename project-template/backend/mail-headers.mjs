import {one} from './database.mjs';
import {hash,requireThat} from './rules.mjs';
const visible=value=>typeof value==='string'&&!/[\u0000-\u001f\u007f]/.test(value);
export const mailboxAddress=s=>visible(s)&&s.length<=254&&
  /^[A-Za-z0-9!#$%&'*+/=?^_{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(s);

export const header=(m,key)=>m.payload?.headers?.find(h=>h.name.toLowerCase()===key)?.value||'';
export const address=value=>{
  const clean=value.trim();
  const email=clean.match(/^[^<>@]*<([^<>]+)>$/)?.[1]||clean;
  return mailboxAddress(email)?email:'';
};

export async function checkContact(tx,recipient){
  const key=hash('outreach:'+recipient.toLowerCase());
  requireThat(!await one(tx,`SELECT 1 FROM bd_suppressions WHERE address_key=$1
    UNION ALL SELECT 1 FROM bd_relationships WHERE lower(body->>'email')=lower($2)
      AND (body->>'stage'='Hold' OR coalesce(body->>'suppression','')<>'' OR body->>'preference'='Phone')
    UNION ALL SELECT 1 FROM website_requests WHERE project IS NULL AND kind='enquiry'
      AND lower(email)=lower($2) AND fields->>'reply'='Phone'`,[key,recipient]),
    409,'Contact paused. Review the hold or phone preference.');
}

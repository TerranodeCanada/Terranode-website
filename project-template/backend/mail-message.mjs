// Apple Mail identifies a message by the RFC Message-ID, never Gmail's
// internal thread key. Treat headers as untrusted and decline unusual IDs.
export const appleMessage=id=>typeof id==='string'&&id.length<=512&&
  /^<[A-Za-z0-9_+.$=-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*>$/.test(id)
    ?'message://'+encodeURIComponent(id):'';

export function messageId(message){
  const headers=message.payload?.headers?.filter(h=>h.name?.toLowerCase()==='message-id');
  const id=headers?.length===1?headers[0].value:null;
  return appleMessage(id)?id:undefined;
}

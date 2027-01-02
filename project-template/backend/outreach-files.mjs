import {hash} from './rules.mjs';
import {materials,bindings} from './outreach-catalog.mjs';
const fileID=id=>typeof id==='string'&&/^[\w-]{10,150}$/.test(id);
export const deckIds=value=>{
  const ids=String(value||'').split(',');
  return materials.map((m,i)=>fileID(ids[i])&&hash(ids[i])===bindings[i]?ids[i]:'');
};

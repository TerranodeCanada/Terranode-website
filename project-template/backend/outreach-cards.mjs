import {readFileSync} from 'node:fs';

// Shared contact artwork for offline review and inline email attachments.
export const contactCards=new Map(['dp','ms','team'].map(key=>[
  key,readFileSync(new URL('./outreach-art/'+key+'.png',import.meta.url))
]));

import {offlineGrant,recordGrant} from './owner-grant.mjs';

export const recordDrive=(tx,p,action)=>recordGrant(tx,p,'drive',action);
export const driveGrant=(db,auth,origin,env)=>offlineGrant(db,auth,origin,env,'drive');

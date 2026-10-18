export const linkLifetimeMs=7*24*60*60*1000;
export type LinkRecord={access_hash:string;continuation_hash:string|null;access_expires_at?:string;links_revoked_at?:string|null;expires_at:string|null};
export function sharedQuoteAccess(q:LinkRecord,digest:string,now=Date.now()){
 if(q.links_revoked_at)return false;
 return (q.access_hash===digest&&Boolean(q.access_expires_at&&Date.parse(q.access_expires_at)>now))||
  (q.continuation_hash===digest&&Boolean(q.expires_at&&Date.parse(q.expires_at)>now));
}

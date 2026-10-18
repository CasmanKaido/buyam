// Only trusted server code supplies the continuation secret. Never return this
// payload through a customer/staff list response or log it.
export function quotationMail(q:{id:string;revision:number;status:string;links_revoked_at?:string|null},secret:string,origin:string) {
  if(q.status!=='approved'||!/^[a-f0-9]{64}$/.test(secret))throw new Error('Invalid quotation notification');
  const base=new URL(origin);
  if(!['http:','https:'].includes(base.protocol)||base.username||base.password)throw new Error('APP_ORIGIN is not configured');
  const link=new URL(`/quote/${q.id}`,base);
  if(!q.links_revoked_at)link.hash=secret;
  return {subject:'Your BuyAm quotation is ready',body:`Your quotation is ready. Review the breakdown and expiry before accepting: ${link.href}`};
}

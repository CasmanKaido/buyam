import {sharedQuoteAccess} from './quote-access';
import {consumeLocalUsage,UsageLimitError} from './usage-policy';
import {submissionHash,previousSubmission,type SubmissionResult} from './submission';
import type {Delivery} from './delivery';
import { withWorkflowStore } from './workflow-store';
import { defaultReviewMinutes } from './quote-review';
import { quoteShipping } from './quote-shipping';
import { randomUUID } from 'node:crypto';
import { recordStaffActivity } from './owner-overview';
import { createDemoOrder, refreshOrderAcceptance } from './order-workflow';
import { acceptRevision, publishRevision } from './quote-workflow';
import { db, hash } from './server';
import { isDemo } from './demo-config';
import { newDemoQuote, withDemoStore, type QuoteRecord } from './demo-store';
import type { validateRequest } from './domain';
import type { CartItem } from './shopping-cart';

export type Access = { customerId: string } | { secret: string };
const customerFields = ['id','product','quantity','variation','status','created_at','approved_at','expires_at','total_minor','breakdown','fx','tracking','note'] as const;
const staffFields = ['id','product','email','url','quantity','variation','address','delivery','status','created_at','total_minor','tracking','note'] as const;
function pick<K extends keyof QuoteRecord>(q: QuoteRecord, fields: readonly K[]): Pick<QuoteRecord,K> {
  return Object.fromEntries(fields.map(key => [key, q[key]])) as Pick<QuoteRecord,K>;
}
function demoPick<K extends keyof QuoteRecord>(q: QuoteRecord, fields: readonly K[]) {
  return { ...pick(q, fields), demo: isDemo(), order_id: q.order_id, breakdown: q.breakdown, fx: q.fx, revision: q.revision, state_version: q.state_version, revisions: q.revisions, conversation: q.conversation, accepted_revision: q.accepted_revision, change_reason: q.change_reason, rejection:q.rejection, items:q.items,shipping:q.shipping,url:q.url,review_started_at:q.review_started_at,review_wait_seconds:q.review_wait_seconds };
}
export function quoteProjection(q:QuoteRecord,staff=false,viewerId?:string){return {...demoPick(q,staff?staffFields:customerFields),...(!staff&&viewerId===q.customer_id?{delivery:q.delivery,shared_link:{expires_at:q.access_expires_at,revoked:Boolean(q.links_revoked_at)}}:{})};}
function accessFilter(access: Access) {
  return 'customerId' in access ? `customer_id=eq.${access.customerId}` : `links_revoked_at=is.null&or=(and(access_hash.eq.${hash(access.secret)},access_expires_at.gt.${encodeURIComponent(new Date().toISOString())}),and(continuation_hash.eq.${hash(access.secret)},expires_at.gt.${encodeURIComponent(new Date().toISOString())}))`;
}
export function canRead(q: QuoteRecord, access: Access) {
  if ('customerId' in access) return q.customer_id === access.customerId;
  return sharedQuoteAccess(q,hash(access.secret));
}
export async function createRequest(input: ReturnType<typeof validateRequest> & {items?:CartItem[];delivery?:Delivery}, customerId: string, accessHash: string,requestId:string):Promise<SubmissionResult> {
  const requestHash=submissionHash(input);
  const values={...input,customer_id:customerId,access_hash:accessHash};
  if(isDemo())return withDemoStore(data=>{
    const previous=previousSubmission(data.quote_submissions??[],customerId,requestId,requestHash);
    if(previous){const q=data.quotes.find(q=>q.id===previous.id);if(!q)throw new Error('Saved request is unavailable');return {...previous,status:q.status,replayed:true};}
    const quota=consumeLocalUsage(data.usage_counters??=[],'quote',customerId);if(!quota.allowed)throw new UsageLimitError('quote',quota.retry_after);
    const q=newDemoQuote(values);q.review_started_at=q.created_at;q.review_wait_seconds=(data.review_settings?.minutes??defaultReviewMinutes)*60;
    data.quotes.push(q);data.quote_submissions??=[];data.quote_submissions.push({customer_id:customerId,request_id:requestId,request_hash:requestHash,quote_id:q.id});
    return {id:q.id,status:q.status,replayed:false};
  });
  const result=await db('rpc/submit_quotation',{method:'POST',body:JSON.stringify({actor:customerId,submission_id:requestId,content_hash:requestHash,new_quote:newDemoQuote(values)})});
  if(result.limited)throw new UsageLimitError('quote',result.retry_after);return result;
}
export async function findSubmission(customerId:string,requestId:string){
 if(isDemo())return withDemoStore(data=>{const previous=data.quote_submissions?.find(row=>row.customer_id===customerId&&row.request_id===requestId);return previous?{id:previous.quote_id}:null;});
 const [row]=await db(`quote_submissions?customer_id=eq.${customerId}&request_id=eq.${requestId}&select=quote_id`);
 return row?{id:row.quote_id}:null;
}
export async function customerQuotes(id: string | null, access: Access,viewerId?:string) {
  if (isDemo()) return withDemoStore(data => data.quotes.filter(q => (!id || q.id === id) && canRead(q, access)).sort((a,b) => b.created_at.localeCompare(a.created_at)).slice(0,100).map(q => ({...demoPick(q, customerFields),...('customerId' in access||viewerId===q.customer_id?{delivery:q.delivery,shared_link:{expires_at:q.access_expires_at,revoked:Boolean(q.links_revoked_at)}}:{})})));
  const rows:QuoteRecord[]=(await db(`quotes?${id ? `id=eq.${id}&` : ''}${accessFilter(access)}&select=*&order=created_at.desc&limit=100`)).filter((q:QuoteRecord)=>canRead(q,access));
  return rows.map(q=>({...demoPick(q,customerFields),...('customerId' in access||viewerId===q.customer_id?{delivery:q.delivery,shared_link:{expires_at:q.access_expires_at,revoked:Boolean(q.links_revoked_at)}}:{})}));
}
export async function staffQuotes() {
  if (isDemo()) return withDemoStore(data => data.quotes.slice().sort((a,b) => b.created_at.localeCompare(a.created_at)).slice(0,100).map(q => demoPick(q, staffFields)));
  const rows:QuoteRecord[]=await db('quotes?select=*&order=created_at.desc&limit=100');return rows.map(q=>demoPick(q,staffFields));
}
export async function staffQuote(id: string): Promise<QuoteRecord | undefined> {
  if (isDemo()) return withDemoStore(data => data.quotes.find(q => q.id === id));
  const [q] = await db(`quotes?id=eq.${id}&select=*`); return q;
}
export async function approvePending(id: string, values: Partial<QuoteRecord>, expectedVersion?: unknown, shippingInput?:unknown, notificationSecret?:string) {
  return withWorkflowStore({quoteId:id,notificationSecret}, data => {
    const q = data.quotes.find(q => q.id === id && q.status === 'requested');
    if (!q) return [];
    const shipping=quoteShipping(data,q,{shipping:shippingInput},values.approved_at!);
    publishRevision(q, expectedVersion, {breakdown:{...values.breakdown!,...(shipping?{international:shipping.cost_usd}:{})},fx:values.fx!,shipping},values.approved_by!,values.approved_at!,false);
    q.continuation_hash = values.continuation_hash!;
    data.approvals.push({ quoteId: id, actorId: q.approved_by!, at: q.approved_at! });
    recordStaffActivity(data,{id:randomUUID(),actor_id:q.approved_by!,action:'Approved quotation',entity:'quote',entity_id:q.id,product:q.product,at:q.approved_at!});
    return [q];
  });
}
export async function acceptApproved(id: string, access: Access, revision?: unknown) {
  return withWorkflowStore({quoteId:id,...('secret' in access?{linkHash:hash(access.secret)}:{})}, data => {
    const q = data.quotes.find(q => q.id === id && canRead(q, access) && q.status === 'approved' && q.expires_at && Date.parse(q.expires_at) > Date.now());
    if (!q) return [];
    const at=new Date().toISOString();
    acceptRevision(q, revision, at);
    const existing=q.order_id?data.orders.find(order=>order.id===q.order_id):undefined;
    if(existing)refreshOrderAcceptance(existing,q,at);
    else{const order=createDemoOrder(q,randomUUID(),at);data.orders.push(order);q.order_id=order.id}
    return [q];
  });
}

import {orderQueue,needsAttention,matchesOrder} from './staff-queues.ts';
import {isCompletedOrder} from './customer-dashboard.ts';
import type {DemoOrder} from './order-workflow.ts';
export const pageSize=25;
export type RecordKind='quotes'|'orders'|'test_orders';
export type PageQuery={page:number;search:string;status:string;queue:string;attention:boolean;history:string};
export type RecordPage<T>={rows:T[];page:number;total:number;pages:number;counts:Record<string,number>};
export function pageQuery(params:URLSearchParams):PageQuery{
 const raw=params.get('page')??'1';if(!/^[1-9]\d{0,5}$/.test(raw)||Number(raw)>100000)throw new Error('Invalid page');
 const search=(params.get('search')??'').trim();if(search.length>200)throw new Error('Search must be 200 characters or fewer.');
 const status=params.get('status')??'all',queue=params.get('queue')??'all',history=params.get('history')??'all';
 if(!/^[a-z_]{1,40}$/.test(status)||!['all','waiting','purchases','shipments','refunds','closed'].includes(queue)||!['all','active','completed'].includes(history))throw new Error('Invalid record filter');
 return {page:Number(raw),search,status,queue,attention:params.get('attention')==='true',history};
}
export function localRecordPage<T extends {id:string;created_at:string;product:string;customer_id?:string|null;status?:string;email?:string;variation?:string}>(records:T[],kind:RecordKind,query:PageQuery,staff:boolean):RecordPage<T>{
 const counts:Record<string,number>={all:records.length,attention:0};
 for(const row of records){const key=kind==='quotes'?row.status!:orderQueue(row as unknown as DemoOrder);counts[key]=(counts[key]??0)+1;if(kind!=='quotes'&&needsAttention(row as unknown as DemoOrder))counts.attention++;}
 const terms=query.search.toLowerCase().split(/\s+/).filter(Boolean);
 const matches=records.filter(row=>{
  if(kind==='quotes')return (query.status==='all'||row.status===query.status)&&terms.every(term=>[row.id,row.product,row.variation,staff?row.email:''].join(' ').toLowerCase().includes(term));
  const order=row as unknown as DemoOrder;
  const haystack=[order.id,order.quote_id,order.product,order.variation,order.tracking_number,order.carrier].join(' ').toLowerCase();
  return (staff?matchesOrder(order,query.search):terms.every(term=>haystack.includes(term)))&&(query.queue==='all'||orderQueue(order)===query.queue)&&(query.status==='all'||(query.status==='refund_pending'?order.refund?.status==='pending':query.status==='refund_simulated'?order.refund?.status==='simulated':order.stage===query.status))&&(!query.attention||needsAttention(order))&&(query.history==='all'||(query.history==='completed')===isCompletedOrder(order));
 }).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
 const pages=Math.max(1,Math.ceil(matches.length/pageSize)),page=Math.min(query.page,pages);
 return {rows:matches.slice((page-1)*pageSize,page*pageSize),page,total:matches.length,pages,counts};
}

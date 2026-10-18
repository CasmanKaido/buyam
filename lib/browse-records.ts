import {db} from './server';
import {isDemo} from './demo-config';
import {withDemoStore,type QuoteRecord} from './demo-store';
import {customerOrder,type DemoOrder} from './order-workflow';
import {quoteProjection} from './quotes';
import {localRecordPage,type PageQuery,type RecordKind,type RecordPage} from './record-page';
export async function browseRecords(kind:RecordKind,actor:string,staff:boolean,query:PageQuery){
 let result:RecordPage<any>&{related_quotes?:QuoteRecord[];related_orders?:DemoOrder[]};
 if(isDemo())result=withDemoStore(data=>{
  const records=(kind==='quotes'?data.quotes:data.orders).filter(row=>staff||row.customer_id===actor);
  const page=localRecordPage(records,kind,query,staff);
  return {...page,related_quotes:kind==='quotes'?[]:data.quotes.filter(q=>page.rows.some(row=>(row as DemoOrder).quote_id===q.id)),related_orders:kind==='quotes'?data.orders.filter(o=>page.rows.some(row=>row.id===o.quote_id)):[]};
 });
 else result=await db('rpc/browse_records',{method:'POST',body:JSON.stringify({record_kind:kind,actor,staff_scope:staff,page_number:query.page,search_text:query.search,state_filter:query.status,lane_filter:query.queue,attention_only:query.attention,history_filter:query.history})});
 return {...result,rows:result.rows.map(row=>kind==='quotes'?quoteProjection(row,staff,actor):staff?row:customerOrder(row)),related_quotes:(result.related_quotes??[]).map(q=>quoteProjection(q,false,actor)),related_orders:(result.related_orders??[]).map(customerOrder)};
}

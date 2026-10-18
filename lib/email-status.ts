export const emailStatuses=['pending','sending','sent','failed','obsolete'] as const;
export type EmailState=typeof emailStatuses[number];
export type EmailStatusRow={id:string;quote_id:string;quote_revision:number|null;status:EmailState;attempts:number;next_attempt_at:string;lease_until:string|null;last_result:string|null;created_at:string;sent_at:string|null};
export type EmailStatusQuery={page:number;status:'all'|EmailState;quote:string};
export const emailPageSize=25;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function emailStatusQuery(params:URLSearchParams):EmailStatusQuery{
 const page=params.get('page')??'1',status=params.get('status')??'all',quote=(params.get('quote')??'').trim();
 if(!/^[1-9]\d{0,5}$/.test(page)||Number(page)>100000)throw new Error('Choose a valid page.');
 if(status!=='all'&&!emailStatuses.includes(status as EmailState))throw new Error('Choose a valid email status.');
 if(quote&&!uuid.test(quote))throw new Error('Enter the full quotation ID, or clear it to see all emails.');
 return {page:Number(page),status:status as EmailStatusQuery['status'],quote:quote.toLowerCase()};
}
// Explicit projection prevents bodies, recipients, subjects and lease secrets from
// leaking even if a future store adapter returns more columns than requested.
export function emailStatusRow(row:EmailStatusRow):EmailStatusRow{
 return {id:row.id,quote_id:row.quote_id,quote_revision:row.quote_revision,status:row.status,attempts:row.attempts,next_attempt_at:row.next_attempt_at,lease_until:row.lease_until,last_result:resultCode(row.last_result),created_at:row.created_at,sent_at:row.sent_at};
}
function resultCode(value:string|null){return value&&(['accepted','network','invalid_response','retry_limit','legacy_review_required','quote_unavailable'].includes(value)||/^http_[1-5]\d{2}$/.test(value))?value:null;}
export function emailJobSummary(row:EmailStatusRow,at:number){
 if(row.status==='sent')return {label:'Provider accepted',detail:'The email provider accepted this message. Inbox delivery is not confirmed.'};
 if(row.status==='obsolete')return {label:'No longer needed',detail:'This quote is unavailable, expired, superseded or its links were revoked. This email will not be sent.'};
 if(row.status==='failed')return {label:'Needs review',detail:row.last_result==='legacy_review_required'?'Delivery history is uncertain. Check provider records before contacting the customer; do not replay this message.':row.last_result==='retry_limit'?'Automatic attempts have stopped. Review provider records and the quotation before contacting the customer.':'Delivery stopped after a provider error. Review provider records and sender setup before contacting the customer.'};
 if(row.status==='sending')return row.lease_until&&Date.parse(row.lease_until)>at?{label:'Sending',detail:'A worker has claimed this message. Refresh for its recorded result.'}:{label:'Waiting for worker recovery',detail:'The previous delivery lease ended without a recorded result. An enabled worker can recover it within the retry window.'};
 return {label:row.attempts?'Waiting to retry':'Queued',detail:Date.parse(row.next_attempt_at)>at?'The next attempt is scheduled for the time below. Delivery must be enabled and a worker running.':'Waiting for an enabled delivery worker. This screen does not send messages.'};
}
export function localEmailStatus(rows:EmailStatusRow[],query:EmailStatusQuery){
 const filtered=rows.filter(row=>(query.status==='all'||row.status===query.status)&&(!query.quote||row.quote_id===query.quote)).sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
 const total=filtered.length,pages=Math.max(1,Math.ceil(total/emailPageSize)),page=Math.min(query.page,pages);
 return {rows:filtered.slice((page-1)*emailPageSize,page*emailPageSize).map(emailStatusRow),total,pages,page};
}

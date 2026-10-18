import {notFound,redirect} from 'next/navigation';
import {currentUser,requireOwner} from '../../../lib/auth';
import {readEmailStatus,emailDeliveryMode} from '../../../lib/email-outbox';
import {emailStatuses,emailStatusQuery,emailJobSummary,type EmailStatusQuery} from '../../../lib/email-status';
import {RecordPager} from '../../components/record-pager';

const date=(value:string)=>new Date(value).toLocaleString('en-NG',{timeZone:'Africa/Lagos'});
const statusNames={pending:'Queued / retrying',sending:'Sending / recovery',sent:'Provider accepted',failed:'Needs review',obsolete:'No longer needed'};
function destination(query:EmailStatusQuery,page=1){const params=new URLSearchParams({status:query.status,page:String(page)});if(query.quote)params.set('quote',query.quote);return `/admin/email-status?${params}`;}
export default async function EmailStatusPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await currentUser();if(!user?.email_confirmed_at)redirect('/login?next=/admin/email-status');
 try{await requireOwner()}catch{notFound()}
 const params=await searchParams,values=new URLSearchParams();for(const key of ['page','status','quote']){const value=params[key];if(typeof value==='string')values.set(key,value);else if(Array.isArray(value))values.set(key,'invalid');}
 let query:EmailStatusQuery={page:1,status:'all',quote:''},error='',data:Awaited<ReturnType<typeof readEmailStatus>>|null=null;
 try{query=emailStatusQuery(values);data=await readEmailStatus(query)}catch(reason){error=reason instanceof Error?reason.message:'Email status could not be loaded.';}
 const mode=data?.mode??emailDeliveryMode();
 return <div className="owner-overview">
  <div className="owner-heading"><div><h1>Email status</h1><p>Quotation emails and delivery exceptions.</p></div><a className="text-button" href={destination(query)}>Refresh</a></div>
  <p><strong>{mode==='demo'?'Demo: no emails are queued or sent.':mode==='paused'?'Email delivery is paused.':mode==='missing_configuration'?'Email delivery needs sender setup.':'Email delivery is enabled.'}</strong> {mode==='enabled'?'An external worker must run to process the queue; this screen cannot confirm it is running.':mode==='demo'?'This view is empty in the normal demo.':mode==='paused'?'Queued emails remain saved until delivery is configured and enabled.':'Messages remain saved until provider credentials and a sender are configured.'}</p>
  <p className="field-help">Provider accepted means the provider received the message, not that it reached an inbox. This page never sends or retries emails.</p>
  <form className="owner-filter" action="/admin/email-status" method="get"><div><label htmlFor="email-status-filter">Email status</label><select id="email-status-filter" name="status" defaultValue={query.status}><option value="all">All statuses</option>{emailStatuses.map(status=><option key={status} value={status}>{statusNames[status]}</option>)}</select></div><div><label htmlFor="email-quote-filter">Quotation ID (optional)</label><input id="email-quote-filter" name="quote" defaultValue={query.quote} placeholder="Full quotation ID" maxLength={36}/></div><button>Apply filters</button><a href="/admin/email-status">Clear filters</a></form>
  {error?<p role="alert" className="error">{error} <a href="/admin/email-status">Reload all email statuses</a></p>:data&&<>
   <p className="field-help">Recorded status as of {date(data.updated_at)} (Lagos). Status can change between refreshes.</p>
   <RecordPager {...data} href={page=>destination(query,page)}/>
   {!data.rows.length&&<p role="status">{query.status!=='all'||query.quote?'No emails match these filters. Clear filters to see all saved statuses.':'No quotation emails have been queued yet. Live quote approvals and revisions create email jobs.'}</p>}
   <ol className="owner-activity">{data.rows.map(row=>{const summary=emailJobSummary(row,Date.parse(data.updated_at));return <li key={row.id}><time dateTime={row.created_at}>{date(row.created_at)} (Lagos)</time><div><strong>Quotation {row.quote_id.slice(0,8)}{row.quote_revision!==null?` · Version ${row.quote_revision}`:' · Legacy email'}</strong><p><span className="badge">{summary.label}</span> · {row.attempts} of 6 attempts</p><p>{summary.detail}</p>{row.status==='sent'&&row.sent_at?<p>Provider accepted at {date(row.sent_at)} (Lagos).</p>:['pending','sending'].includes(row.status)&&<p>{row.status==='sending'&&row.lease_until?'Worker lease ends':'Next eligible attempt'}: {date(row.status==='sending'&&row.lease_until?row.lease_until:row.next_attempt_at)} (Lagos).</p>}<small>Quote ID: {row.quote_id}</small></div><a href={`/quote/${row.quote_id}`}>Review quotation</a></li>})}</ol>
  </>}
 </div>;
}

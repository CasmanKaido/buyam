import {notFound,redirect} from 'next/navigation';
import {currentUser,requireStaff,requireOwner} from '../../../lib/auth';
import {readPaymentStatus} from '../../../lib/payment-status-store';
import {paymentStatuses,paymentStatusQuery,paymentSummary,type PaymentStatusQuery} from '../../../lib/payment-status';
import {isDemo} from '../../../lib/demo-config';
import {refundControlsFor} from '../../../lib/refunds';
import {RefundControls} from './refund-controls';
import {RecordPager} from '../../components/record-pager';
const date=(value:string)=>new Date(value).toLocaleString('en-NG',{timeZone:'Africa/Lagos'});
const names={pending:'Pending',success:'Confirmed · TEST',failed:'Failed',needs_review:'Needs review'};
function destination(query:PaymentStatusQuery,page=1){const params=new URLSearchParams({status:query.status,page:String(page)});if(query.order)params.set('order',query.order);return `/admin/payments?${params}`;}
export default async function PaymentStatusPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const user=await currentUser();if(!user?.email_confirmed_at)redirect('/login?next=/admin/payments');
 try{await requireStaff()}catch{notFound()}
 const params=await searchParams,values=new URLSearchParams();for(const key of ['page','status','order']){const value=params[key];if(typeof value==='string')values.set(key,value);else if(Array.isArray(value))values.set(key,'invalid');}
 let query:PaymentStatusQuery={page:1,status:'all',order:''},error='',data:Awaited<ReturnType<typeof readPaymentStatus>>|null=null;
 try{query=paymentStatusQuery(values);data=await readPaymentStatus(query)}catch(reason){error=reason instanceof Error?reason.message:'Payment status could not be loaded.'}
 let owner=false;try{if(!isDemo()){await requireOwner();owner=true}}catch{}
 let controls:Awaited<ReturnType<typeof refundControlsFor>>=[],refundError='';
 if(owner&&data)try{controls=await refundControlsFor(data.rows.map(row=>row.reference))}catch{refundError='TEST refund controls could not be loaded. Refresh this page before requesting a refund.';}
 return <div className="owner-overview">
  <div className="owner-heading"><div><h1>Payments</h1><p>Confirmation and payments that need attention.</p></div><a className="text-button" href={destination(query)}>Refresh</a></div>
  <p><strong>{data?.demo?'Demo: no provider payments.':'Paystack TEST mode.'}</strong> Sandbox receipts do not mark real orders paid or start purchases.</p>
  <form className="owner-filter" action="/admin/payments" method="get"><div><label htmlFor="payment-status-filter">Payment status</label><select id="payment-status-filter" name="status" defaultValue={query.status}><option value="all">All statuses</option>{paymentStatuses.map(status=><option key={status} value={status}>{names[status]}</option>)}</select></div><div><label htmlFor="payment-order-filter">Order ID (optional)</label><input id="payment-order-filter" name="order" defaultValue={query.order} placeholder="Full order ID" maxLength={36}/></div><button>Apply filters</button><a href="/admin/payments">Clear filters</a></form>
  {refundError&&<p role="alert" className="error">{refundError}</p>}
  {error?<p role="alert" className="error">{error} <a href="/admin/payments">Reload all payments</a></p>:data&&<>
   <p className="field-help">Recorded as of {date(data.updated_at)} (Lagos). Recovery times show eligibility; a scheduled worker must run to check them.</p>
   <RecordPager {...data} href={page=>destination(query,page)}/>
   {!data.rows.length&&<p role="status">{query.status!=='all'||query.order?'No payments match these filters. Clear filters to see all saved payments.':'No Paystack checkouts have been recorded yet.'}</p>}
   <ol className="owner-activity">{data.rows.map(row=>{const summary=paymentSummary(row,Date.parse(data.updated_at)),refund=controls.find(item=>item.reference===row.reference);return <li key={row.reference}><time dateTime={row.created_at}>{date(row.created_at)} (Lagos)</time><div><strong>{new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(row.amount_minor/100)} · Version {row.quote_revision}</strong><p><span className="badge">{summary.label}</span></p><p>{summary.detail}</p>{row.verified_at&&<p>Provider checked: {date(row.verified_at)} (Lagos).</p>}<p>Recovery checks: {row.recheck_attempts} of 12{row.recheck_last_at?` · Last attempt ${date(row.recheck_last_at)} (Lagos)`:''}.</p>{['initializing','pending'].includes(row.status)&&!row.recheck_stopped&&<p>Next eligible check: {date(row.recheck_next_at)} (Lagos).</p>}<small>Reference: {row.reference}</small>{refund&&<RefundControls run={refund.run} initial={refund.refund}/>}</div><a href={`/admin/orders?search=${row.order_id}`}>Review order</a></li>})}</ol>
  </>}
 </div>;
}

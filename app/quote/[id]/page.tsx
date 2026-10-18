'use client';
import type {Delivery} from '../../../lib/delivery';
import {DeliveryDetails} from '../../components/delivery-details';
import {quoteMoney,type Breakdown} from '../../../lib/domain';
import {QuoteWait} from '../../components/quote-wait';
import {ShippingBreakdown} from '../../components/shipping-breakdown';
import type {ShippingSnapshot} from '../../../lib/shipping';
import { QuoteItems } from '../../components/quote-items';
import type { CartItem } from '../../../lib/shopping-cart';
import { use, useCallback, useEffect, useRef, useState } from 'react';
import { pickQuoteResponse } from '../../../lib/quote-response';
import type { QuoteMessage, QuoteRevision, QuoteRejection } from '../../../lib/quote-workflow';
import { RejectionNotice } from '../../components/quote-rejection';
import { Conversation, PriceHistory, naira } from '../../components/quote-history';

type Quote={shared_link?:{expires_at:string;revoked:boolean};delivery?:Delivery;address?:string;url?:string;review_started_at?:string;review_wait_seconds?:number;shipping?:ShippingSnapshot;items?:CartItem[];id:string;status:string;product:string;quantity:number;variation:string;created_at:string;expires_at:string|null;total_minor:number|null;breakdown:Breakdown|null;fx:number|null;tracking:string;note:string;demo?:boolean;order_id?:string|null;revision?:number;state_version?:number;revisions?:QuoteRevision[];conversation?:QuoteMessage[];change_reason?:string;rejection?:QuoteRejection};
function headers():Record<string,string> {
  const secret=window.location.hash.slice(1);
  if(secret&&!/^[a-f0-9]{64}$/.test(secret))throw new Error('Open the complete secure quotation link.');
  return secret?{Authorization:`Bearer ${secret}`} : {};
}
export default function QuotePage({params}:{params:Promise<{id:string}>}) {
  const {id}=use(params);
  const activeId=useRef<string|null>(id),accountAccess=useRef(false);
  const [q,setQ]=useState<Quote|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[now,setNow]=useState(Date.now()),[busy,setBusy]=useState(false);
  const [lastChecked,setLastChecked]=useState<number|null>(null),[refreshing,setRefreshing]=useState(false);
  const load=useCallback(async()=>{
    let response=await fetch(`/api/v1/quotes?id=${id}`,{headers:accountAccess.current?{}:headers(),cache:'no-store'});
    if(response.status===404&&window.location.hash&&!accountAccess.current){const owned=await fetch(`/api/v1/quotes?id=${id}`,{cache:'no-store'});if(owned.ok){response=owned;accountAccess.current=true;}}
    const data=await response.json();if(!response.ok){if([401,403,404].includes(response.status))setQ(null);throw new Error(window.location.hash?'This shared link is unavailable. Sign in to open your own quotation.':data.error);}if(activeId.current===id){setQ(current=>pickQuoteResponse(current,data));setError('');setLastChecked(Date.now())}
  },[id]);
  useEffect(()=>{
    let active=true;activeId.current=id;accountAccess.current=false;
    const refresh=()=>{if(active)void load().catch(e=>{if(active)setError(e.message)})};
    refresh();const polling=setInterval(()=>{if(!document.hidden&&navigator.onLine)refresh()},10000),clock=setInterval(()=>setNow(Date.now()),1000);
    const resume=()=>{if(!document.hidden)refresh()};document.addEventListener('visibilitychange',resume);window.addEventListener('online',resume);
    return()=>{active=false;activeId.current=null;clearInterval(polling);clearInterval(clock);document.removeEventListener('visibilitychange',resume);window.removeEventListener('online',resume)};
  },[load]);
  async function checkForUpdates() {
    setRefreshing(true);
    try {await load()} catch(e){setError(e instanceof Error?e.message:'Unable to refresh. Try again.')} finally {setRefreshing(false)}
  }
  async function accept() {
    setBusy(true);setError('');setMessage('');
    try {const response=await fetch('/api/v1/accept',{method:'POST',headers:{'Content-Type':'application/json',...(accountAccess.current?{}:headers())},body:JSON.stringify({id,revision:q?.revision})});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage('Your quotation has been accepted.')}
    catch(e){setError(e instanceof Error?e.message:'Unable to accept')}
    finally{setBusy(false)}
  }
  async function sendReply(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();const form=e.currentTarget;setBusy(true);setError('');setMessage('');
    try {const response=await fetch('/api/v1/quotes/actions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action:'reply',expectedVersion:q?.state_version,text:new FormData(form).get('text')})});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage('Reply sent. The team can continue reviewing your request.');form.reset()}
    catch(e){setError(e instanceof Error?e.message:'Unable to send your reply')}
    finally{setBusy(false)}
  }
  async function revokeLinks(){
    setBusy(true);setError('');setMessage('');
    try{const response=await fetch('/api/v1/quotes/link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,version:q?.state_version})});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage('Shared links are off. You can still open this quote from your account.');}
    catch(e){setError(e instanceof Error?e.message:'Unable to turn off shared links. Try again.');}finally{setBusy(false);}
  }
  const expired=Boolean(q?.expires_at&&Date.parse(q.expires_at)<=now);
  const waiting=q?.status==='requested'||q?.status==='needs_information';
  const previous=q?.revisions?.at(-2);
  const difference=previous&&q?.total_minor!==null&&q?.total_minor!==undefined?q.total_minor-previous.total_minor:null;
  const costRows=q?.breakdown&&q.fx!==null&&q.total_minor!==null?quoteMoney(q.breakdown,q.fx,q.total_minor).rows:null;
  const quoteTitle=q?.status==='rejected'?'Request declined':q?.status==='needs_information'?'Your reply is needed':q?.status==='accepted'?'Quote accepted':q?.status==='approved'?(expired?'Quote expired':'Your quote is ready'):'Your request';
  return <div className="simple-quote quote-workspace">
    <div className="quote-request-meta"><a className="quote-back" href="/account?view=quotes">Back to my quotes</a>{q&&<time dateTime={q.created_at}>Submitted {new Date(q.created_at).toLocaleDateString('en-NG',{timeZone:'Africa/Lagos',day:'numeric',month:'short',year:'numeric'})}</time>}</div>
    <div className="quote-page-heading"><h1>{quoteTitle}</h1></div>
    {error&&<div className="quote-load-error"><p role="alert" className="error">{error}</p><button className="text-button" disabled={refreshing} onClick={()=>void checkForUpdates()}>{refreshing?'Checking…':'Retry loading quote'}</button>{!q&&<p><a href={`/login?next=${encodeURIComponent('/quote/'+id)}`}>Sign in to view your quote</a></p>}</div>}
    {message&&<p role="status">{message}</p>}
    {!q&&!error&&<p role="status">Loading your item details…</p>}
    {q&&<div className="quote-layout"><div className="quote-main">
      {q.status==='needs_information'&&<p className="notice">The team needs your reply below before preparing your quote.</p>}
      {q.items?.length?<QuoteItems items={q.items}/>:<section className="quote-single-product"><h2>{q.product}</h2><p>Quantity {q.quantity}{q.variation?` · ${q.variation}`:''}</p>{q.url&&<a href={q.url} target="_blank" rel="noreferrer">View store listing</a>}</section>}
      {q.status==='requested'&&<QuoteWait quote={q} now={now} disconnected={Boolean(error)} lastChecked={lastChecked} refreshing={refreshing} onRefresh={()=>void checkForUpdates()}/>}
      {q.status==='rejected'&&q.rejection&&<RejectionNotice decision={q.rejection} customer/>}
      {!waiting&&q.total_minor!==null&&<>
        {(q.revision??0)>1&&<p className="notice">This quote has been revised. {q.change_reason} {q.status==='approved'?'Review the new price and accept this version to continue.':''}{previous&&difference!==null&&<span className="quote-change">Previously {naira(previous.total_minor)} · {difference===0?'Total unchanged':`${naira(Math.abs(difference))} ${difference>0?'increase':'decrease'}`}</span>}</p>}
        {costRows&&<section className="quote-receipt" aria-label="Quote cost breakdown"><h2>Your costs</h2>{Object.entries(costRows).map(([key,value])=><div className="row" key={key}><span>{({product:'Product',usDelivery:'US delivery',international:'International shipping',customs:'Customs',localDelivery:'Nigerian delivery',service:'Service fee'} as Record<string,string>)[key]||key}</span><strong>{naira(value)}</strong></div>)}</section>}
        {q.shipping&&<ShippingBreakdown shipping={q.shipping}/>}
        <section className="quote-decision" aria-label="Quote total and next step">
          <div className="quote-total"><span>Total to Nigeria</span><strong className="amount">{naira(q.total_minor)}</strong></div>
          <p className="quote-validity">Exchange rate: ₦{q.fx} / $1{q.revision?` · Version ${q.revision}`:''}</p>
          {q.expires_at&&<p className="quote-validity">{expired?'Expired':'Valid until'} <time dateTime={q.expires_at}>{new Date(q.expires_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})} WAT</time></p>}
          {q.status==='approved'&&!expired&&<><p id="quote-accept-explanation" className="quote-commitment">Accept this quote to continue to your order. No payment or purchase happens when you accept.{q.demo?' Checkout is a demo; no real money moves.':''}</p><button disabled={busy} aria-describedby="quote-accept-explanation" onClick={()=>void accept()}>{busy?'Saving…':q.revision&&q.revision>1?`Accept version ${q.revision}`:'Accept quote & continue'}</button></>}
          {q.status==='accepted'&&<><p className="quote-commitment">Quote accepted. Payments are not connected yet. Do not send money.</p>{q.order_id&&<a className="button" href={`/orders/${q.order_id}`}>View order & tracking</a>}</>}
          {expired&&q.status==='approved'&&<p className="quote-commitment">This quote can no longer be accepted. The team needs to issue a fresh quote before you can continue. <a href="/account?view=quotes">Return to my quotes</a></p>}
        </section>
      </>}
      {waiting&&q.shipping&&<ShippingBreakdown shipping={q.shipping}/>}
      {q.delivery&&<section><h2>Delivery details</h2><DeliveryDetails delivery={q.delivery}/></section>}
      <Conversation messages={q.conversation??[]}/>
      {q.status==='needs_information'&&<form onSubmit={e=>void sendReply(e)}><label htmlFor="reply">Your reply to the team</label><textarea id="reply" name="text" minLength={5} maxLength={2000} required placeholder="Confirm the size, colour or other requested details."/><button disabled={busy}>{busy?'Sending…':'Send reply'}</button></form>}
      <PriceHistory revisions={q.revisions??[]} current={q.revision??0}/>
      {q.tracking&&<p>Tracking: {q.tracking}</p>}{q.note&&<p>{q.note}</p>}
      {q.shared_link&&<details className="listing-details"><summary>Shared quote links</summary>{q.shared_link.revoked?<p>Shared links are off. Open this quote from My quotes when signed in.</p>:<><p>The original link expires {new Date(q.shared_link.expires_at).toLocaleDateString('en-NG',{timeZone:'Africa/Lagos'})}. Approval email links expire with their quote. Turning sharing off disables all links to this quote; your account access and order stay available.</p><button className="text-button" disabled={busy} onClick={()=>void revokeLinks()}>{busy?'Saving…':'Turn off shared links'}</button></>}</details>}
      <p className="request-reference">Request reference <span>{q.id}</span></p>
    </div><section className="quote-faq" aria-labelledby="quote-faq-title">
      <h2 id="quote-faq-title">Frequently asked questions</h2>
      <div className="quote-faq-answers">
        <article><h3>What happens next?</h3><p>{q.status==='rejected'?'You can request a different item using a supported store link. The team’s explanation stays in your quote history.':q.status==='needs_information'?'Reply to the team’s question above. They can then continue reviewing your request.':q.status==='approved'?(expired?'The team needs to issue a fresh quote before you can continue. Check My quotes for updates.':'Review the delivery costs and total above, then accept this quote to continue to your order.'):q.status==='accepted'?(q.demo?'Your order is ready for demo checkout. Open your order to see its current progress and history.':'Payment will be the next step once connected. Accepting alone does not start purchasing.'):'The team checks the item price and delivery costs, then your quote appears here. You can also find it in My quotes.'}</p></article>
        <article><h3>How is shipping worked out?</h3><p>Shipping is priced by kilogram using the rate set by the team. They confirm the package weight and dimensions before issuing your quote. Your quote shows the charged weight, rate and calculation.</p></article>
        <article><h3>Does accepting a quote take payment?</h3><p>No. Acceptance confirms the quote you want to continue with; it does not pay for or purchase the item.{q.demo?' This is a demo. No real money moves.':''}</p></article>
      </div>
    </section></div>}
  </div>;
}

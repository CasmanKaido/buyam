'use client';
import {useRecordPage} from '../components/use-record-page';
import {RecordPager} from '../components/record-pager';
import type {Delivery} from '../../lib/delivery';
import {DeliveryDetails} from '../components/delivery-details';
import {PricingSettingsEditor} from './pricing-settings';
import {ReviewSettingsEditor} from './review-settings';
import {ShippingSettingsEditor} from './shipping-settings';
import {PackageLibrary} from './package-library';
import {PackageEditor} from './package-editor';
import type {ShippingSettings,ShippingSnapshot} from '../../lib/shipping';
import { CartItems } from '../components/cart-items';
import type { CartItem } from '../../lib/shopping-cart';
import { useState } from 'react';
import type { Breakdown } from '../../lib/domain';
import {initialQuoteCharges,type QuotePricingSuggestion} from '../../lib/quote-pricing';
import type { QuoteMessage, QuoteRevision, QuoteRejection } from '../../lib/quote-workflow';
import { RejectionNotice } from '../components/quote-rejection';
import { nextQuoteAction } from '../../lib/staff-queues';
import { Conversation, PriceHistory } from '../components/quote-history';

type Q={delivery?:Delivery;shipping?:ShippingSnapshot;items?:CartItem[];id:string;product:string;email:string;url:string;quantity:number;variation:string;address:string;status:string;expires_at?:string;state_version?:number;revision?:number;breakdown?:Breakdown;fx?:number;conversation?:QuoteMessage[];revisions?:QuoteRevision[];rejection?:QuoteRejection};
const charges=[['product','Product total'],['usDelivery','US delivery'],['international','International shipping'],['customs','Customs'],['localDelivery','Nigerian delivery'],['service','Service fee']] as const;
function PriceEditor({quote,demo,revising,busy,submit,settings}:{settings:ShippingSettings|null;quote:Q;demo:boolean;revising:boolean;busy:boolean;submit:(e:React.FormEvent<HTMLFormElement>,q:Q,revising:boolean)=>void}) {
  const initial=initialQuoteCharges(quote);
  const [values,setValues]=useState<Record<string,string>>(()=>Object.fromEntries(charges.map(([key])=>[key,initial[key]===undefined?'':String(initial[key])])));
  const [fx,setFx]=useState(quote.fx===undefined?'':String(quote.fx));
  const [applying,setApplying]=useState(false),[verified,setVerified]=useState(false);
  const [suggestion,setSuggestion]=useState<QuotePricingSuggestion|null>(null);
  const [percentageBasis,setPercentageBasis]=useState<number|null>(null);
  const [feedback,setFeedback]=useState(''),[failed,setFailed]=useState(false);
  function edit(key:string,value:string){
    setValues(previous=>({...previous,[key]:value,...(key==='product'&&percentageBasis!==null?{service:''}:{})}));
    if(key==='product'&&percentageBasis!==null){setPercentageBasis(null);setFeedback('Product total changed. Reapply pricing rules or enter the service fee again.');setFailed(false);}
    if(key==='service')setPercentageBasis(null);
  }
  async function applyRules(){
    setApplying(true);setFailed(false);setFeedback('');setVerified(false);
    try{
      const response=await fetch('/api/v1/admin/quote-pricing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:quote.id,expectedVersion:quote.state_version??0,product:values.product===''?null:Number(values.product)})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Unable to load pricing rules. Try again or enter verified charges manually.');
      const result=data as QuotePricingSuggestion;
      setValues(previous=>({...previous,...Object.fromEntries(Object.entries(result.charges).map(([key,value])=>[key,String(value)]))}));
      setFx(String(result.fx));setSuggestion(result);setPercentageBasis(result.service_mode==='percentage'?result.product:null);
      setFeedback('Current fees and exchange rate applied. Review every amount before approving.');
    }catch(error){setFailed(true);setFeedback(error instanceof Error?error.message:'Unable to load pricing rules. Try again or enter verified charges manually.');}
    finally{setApplying(false)}
  }
  return <form onChange={e=>{if(!(e.target instanceof HTMLInputElement)||e.target.name!=='pricing-confirmed')setVerified(false)}} onSubmit={e=>{
    if(applying){e.preventDefault();return;}
    if(suggestion&&Date.parse(suggestion.expires_at)<=Date.now()){e.preventDefault();setVerified(false);setFailed(true);setFeedback('The applied exchange rate has expired. Reapply pricing rules or enter a verified rate manually.');return;}
    submit(e,quote,revising);
  }}>
    {!quote.breakdown&&<p className="field-help">{initial.product!==undefined?'Product total starts from the listing subtotal. Verify it against the store. ':'Enter the verified product total. '}All USD amounts cover the entire quantity.</p>}
    <label htmlFor={`${quote.id}-product`}>Product total (USD)</label><input id={`${quote.id}-product`} name="product" type="number" min="0" step="0.01" required value={values.product} disabled={applying||busy} onChange={e=>edit('product',e.target.value)}/>
    <button type="button" className="text-button" disabled={applying||busy||!values.product} onClick={()=>void applyRules()}>{applying?'Loading pricing rules…':'Use current pricing rules'}</button>
    <p className="field-help">Replaces delivery allowances, customs, service fee and exchange rate. Product total and package measurements stay as entered. You can edit all charges.</p>
    {feedback&&<p role={failed?'alert':'status'} className={failed?'error':'field-help'}>{feedback}</p>}
    {suggestion&&<p className="field-help">Pricing rules v{suggestion.version} · Rate valid until {new Date(suggestion.expires_at).toLocaleString('en-NG')}. {suggestion.service_mode==='percentage'?`Service fee: ${suggestion.service_value}% of USD ${suggestion.product.toFixed(2)} when applied.`:'Fixed service fee when applied.'}{suggestion.reference&&<> Reference: {suggestion.reference.rate.toFixed(2)} NGN/USD + {suggestion.markup?.toFixed(2)} extra, published {new Date(suggestion.reference.updated_at).toLocaleString('en-NG')}. <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">ExchangeRate-API</a>.</>}</p>}
    <div className="two">{charges.filter(([key])=>key!=='product'&&!(quote.items?.length&&key==='international')).map(([key,label])=><div key={key}><label htmlFor={`${quote.id}-${key}`}>{label} (USD)</label><input id={`${quote.id}-${key}`} name={key} type="number" min="0" step="0.01" required value={values[key]} disabled={applying||busy} onChange={e=>edit(key,e.target.value)}/></div>)}</div>
    {quote.items?.length&&<PackageEditor key={`${quote.state_version}-${settings?.version}`} quoteId={quote.id} version={quote.state_version??0} items={quote.items} settings={settings} previous={quote.shipping} prefix={quote.id}/>}
    <label htmlFor={`${quote.id}-fx`}>Exchange rate (NGN per USD)</label><input id={`${quote.id}-fx`} name="fx" type="number" min="0.01" step="0.01" required value={fx} disabled={applying||busy} onChange={e=>{setFx(e.target.value);setSuggestion(null)}}/>
    {revising&&<><label htmlFor={`${quote.id}-reason`}>What changed and why?</label><textarea id={`${quote.id}-reason`} name="reason" required minLength={5} maxLength={2000} placeholder="For example: the seller’s price changed."/><p className="notice">The customer will see this reason and the previous price. Any earlier acceptance will be cleared.</p></>}
    <p>Amounts cover the entire quantity. {revising?'The new version':'Approval'} is valid for 24 hours.</p>
    <label className="package-confirm"><input name="pricing-confirmed" type="checkbox" required checked={verified} onChange={e=>setVerified(e.target.checked)} disabled={applying||busy}/>I checked the product price, all charges and exchange rate.</label>
    <button disabled={applying||busy||Boolean(quote.items?.length&&!settings)}>{busy?'Saving…':revising?'Issue revised quotation':demo?'Approve demo quotation':'Approve quotation & notify customer'}</button>
  </form>;
}

export default function StaffQueue({demo=false,canManageRates=true,initialWorkspace='requests'}:{demo?:boolean;canManageRates?:boolean;initialWorkspace?:'requests'|'rates'}) {
  const workspace=initialWorkspace;
  const [settings,setSettings]=useState<ShippingSettings|null>(null);
  const [search,setSearch]=useState(''),[status,setStatus]=useState('requested');
  const browser=useRecordPage<Q>('/api/v1/admin/quotes',{search,status});const rows=browser.rows,load=browser.refresh;
  const [message,setMessage]=useState(''),[error,setError]=useState(false),[busy,setBusy]=useState(false);
  async function run(path:string,payload:Record<string,unknown>,success:string) {
    setBusy(true);setError(false);setMessage('');
    try {const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage(success);return true}
    catch(e){setError(true);setMessage(e instanceof Error?e.message:'Unable to update request');return false}
    finally{setBusy(false)}
  }
  function approve(e:React.FormEvent<HTMLFormElement>,q:Q,revising:boolean) {
    e.preventDefault();const form=new FormData(e.currentTarget);
    const breakdown=Object.fromEntries(charges.map(([key])=>[key,Number(form.get(key))]));
    void run(revising?'/api/v1/quotes/actions':'/api/v1/admin/quotes',{id:q.id,action:revising?'revise':undefined,expectedVersion:q.state_version,fx:Number(form.get('fx')),breakdown,shipping:q.items?.length?{confirmed:form.get('shipping-confirmed')==='on',settings_version:Number(form.get('shipping-version')),lines:q.items.map((_,index)=>Object.fromEntries(['weight_kg','length_cm','width_cm','height_cm'].map(key=>[key,form.get(`shipping-${index}-${key}`)?Number(form.get(`shipping-${index}-${key}`)):null])))}:undefined,reason:form.get('reason')},revising?'New version issued. The customer must review and accept it again.':demo?'Demo quotation approved. Open the customer view to review it.':'Quotation approved. The customer can view it in their account.');
  }
  async function ask(e:React.FormEvent<HTMLFormElement>,q:Q) {
    e.preventDefault();const form=e.currentTarget;
    const success=await run('/api/v1/quotes/actions',{id:q.id,action:'clarify',expectedVersion:q.state_version,text:new FormData(form).get('text')},'Question sent to the customer’s request page.');
    if(success)form.reset();
  }
  async function decline(e:React.FormEvent<HTMLFormElement>,q:Q){
    e.preventDefault();const form=e.currentTarget;
    const success=await run('/api/v1/quotes/actions',{id:q.id,action:'reject',expectedVersion:q.state_version,reason:new FormData(form).get('reason')},'Request declined. The customer can read the decision and request another item.');
    if(success)form.reset();
  }
  const visible=rows;

  return <div className="simple-staff"><div className="workspace-heading"><h1>{workspace==='rates'?'Rates & quote timing':'Quotation requests'}</h1>{workspace==='requests'&&<button className="text-button" disabled={busy} onClick={()=>{setBusy(true);void load().catch(e=>{setError(true);setMessage(e.message)}).finally(()=>setBusy(false))}}>Refresh</button>}</div>

    {<div hidden={workspace!=='rates'}><ShippingSettingsEditor changed={setSettings} readOnly={!canManageRates} demo={demo}/><ReviewSettingsEditor readOnly={!canManageRates}/><PricingSettingsEditor readOnly={!canManageRates}/></div>}
    <div hidden={workspace!=='requests'} className="request-workspace">{<p className="field-help"><a href="/admin?view=rates#review-timing">Set customer wait time</a></p>}
    <div className="request-summary-grid" aria-label="Request overview">{[{key:'requested',label:'Need a quote',description:'Ready for staff review'},{key:'needs_information',label:'Waiting on customer',description:'Details requested'},{key:'approved',label:'Awaiting acceptance',description:'Quote sent for review'}].map(item=><button type="button" className="request-stat" key={item.key} aria-pressed={status===item.key} onClick={()=>setStatus(item.key)}><span>{item.label}</span><strong>{busy||browser.loading?'—':browser.counts[item.key]??0}</strong><small>{item.description}</small></button>)}</div>
    <section className="queue-tools" aria-label="Find quotation requests"><div className="queue-filters"><div><label htmlFor="quote-search">Search requests</label><input id="quote-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Item, customer email or request ID"/></div><div><label htmlFor="quote-status">Request status</label><select id="quote-status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="requested">Awaiting quotation</option>{<option value="needs_information">Awaiting customer reply</option>}<option value="approved">Awaiting acceptance</option><option value="accepted">Accepted</option>{<option value="rejected">Declined</option>}</select></div></div><p role="status">{busy||browser.loading?'Loading requests…':`${browser.total} matching requests`}</p>{(search||status!=='all')&&<button className="text-button" onClick={()=>{setSearch('');setStatus('all')}}>Clear filters</button>}</section>
    {browser.error&&<p className="error" role="alert">{browser.error} <button type="button" className="text-button" onClick={()=>void load().catch(()=>{})}>Retry</button></p>}
    <p role={error?'alert':'status'} className={error?'error':''}>{message}</p>
    {!busy&&!browser.loading&&!browser.error&&rows.length===0&&!message&&<p>No requests match these filters. Clear filters to see all requests.</p>}
    {!busy&&rows.length>0&&!visible.length&&<section className="queue-empty"><h2>No requests match these filters.</h2><p>Try another status or clear your search.</p></section>}
    <RecordPager page={browser.page} pages={browser.pages} total={browser.total} busy={busy||browser.loading} onPage={browser.setPage}/>
    {visible.map(q=><article className="compact-request" key={q.id}><details><summary className="request-summary"><span><strong>{q.product}</strong><small>{q.email} · {q.quantity} unit{q.quantity===1?'':'s'}</small></span><span className="badge">{({requested:'Needs a quote',needs_information:'Waiting for reply',approved:'Waiting for acceptance',accepted:'Accepted',rejected:'Declined'} as Record<string,string>)[q.status]??q.status.replaceAll('_',' ')}{q.revision?` · Version ${q.revision}`:''}</span></summary><div className="request-body"><section className="queue-next"><h3>Next: {nextQuoteAction(q.status,q.expires_at)}</h3>{q.status==='accepted'&&<a href="/admin/orders">Open orders & fulfilment</a>}</section>{<a href={`/quote/${q.id}`}>Open customer view</a>}<p>{q.email} · Qty {q.quantity} · {q.variation}</p><DeliveryDetails delivery={q.delivery} address={q.address}/><a href={q.url} target="_blank" rel="noreferrer">Review store listing ↗</a>
      {q.status==='rejected'&&q.rejection&&<RejectionNotice decision={q.rejection}/>}
      <CartItems items={q.items}/>{<Conversation messages={q.conversation??[]}/>}
      {q.status==='needs_information'&&<p className="notice">Waiting for the customer’s reply. Refresh requests to check for their response.</p>}
      {q.status==='requested'&&<><details className="queue-editor"><summary>Prepare quotation</summary><PriceEditor key={`${q.id}-${q.state_version}`} quote={q} demo={demo} revising={false} busy={busy} submit={approve} settings={settings}/></details>{<details className="clarification-editor"><summary>Ask the customer for missing details</summary><form onSubmit={e=>void ask(e,q)}><label htmlFor={`${q.id}-question`}>What do you need to know?</label><textarea id={`${q.id}-question`} name="text" minLength={5} maxLength={2000} required placeholder="Please confirm the exact size and colour."/><button disabled={busy}>Request clarification</button></form></details>}</>}
      {['approved','accepted'].includes(q.status)&&<details className="revision-editor"><summary>Revise this quotation</summary><PriceEditor key={`${q.id}-${q.state_version}`} quote={q} demo={demo} revising busy={busy} submit={approve} settings={settings}/></details>}
      {['requested','needs_information'].includes(q.status)&&<details className="rejection-editor"><summary>Decline this request</summary><form onSubmit={e=>void decline(e,q)}><p>Close this request if the item is unavailable or cannot be supported. The customer will see your explanation. To proceed later, they must submit a new request.</p><label htmlFor={`${q.id}-decline`}>Reason shown to the customer</label><textarea id={`${q.id}-decline`} name="reason" minLength={5} maxLength={2000} required placeholder="Explain why the item cannot be fulfilled and suggest a practical next step."/><button disabled={busy}>{busy?'Saving…':'Decline request'}</button></form></details>}
      {<PriceHistory revisions={q.revisions??[]} current={q.revision??0}/>}
      {['approved','accepted'].includes(q.status)&&q.shipping&&q.items?.length&&<PackageLibrary quoteId={q.id} version={q.state_version??0} items={q.items}/>}
    </div></details></article>)}
    </div>
  </div>;
}

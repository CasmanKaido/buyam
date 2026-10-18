'use client';
import {ShippingBreakdown} from '../../components/shipping-breakdown';
import type {ShippingSnapshot} from '../../../lib/shipping';
import { CartItems } from '../../components/cart-items';
import { useRef, useState } from 'react';
import { type DemoOrder, type DemoPaymentAttempt } from '../../../lib/order-workflow';
import { naira } from '../../components/quote-history';
export default function Checkout({order,onUpdate}:{order:DemoOrder;onUpdate:(order:DemoOrder)=>void}) {
 const [reviewing,setReviewing]=useState(false),[outcome,setOutcome]=useState('success'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [result,setResult]=useState<DemoPaymentAttempt|null>(null);
 // Keep the same attempt when a response is lost; retrying must not pay twice.
 const pending=useRef<{id:string;outcome:string;version:number;revision:number}|null>(null);
 async function submit(e:React.FormEvent<HTMLFormElement>) {
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  const attempt=pending.current??{id:crypto.randomUUID(),outcome,version:order.version,revision:order.quote_revision};pending.current=attempt;
  try{
   const response=await fetch('/api/v1/demo/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:order.id,attemptId:attempt.id,outcome:attempt.outcome,expectedVersion:attempt.version,quoteRevision:attempt.revision})});
   const data=await response.json();
   if(!response.ok){pending.current=null;throw new Error(data.error||'Checkout could not be completed. Refresh and try again.')}
   pending.current=null;setResult(data.attempt);onUpdate(data.order);setReviewing(false);
  }catch(e){setError(e instanceof Error?e.message:'Unable to complete checkout. Try again. Your attempt will be safely retried.')}
  finally{setBusy(false)}
 }
 const paid=order.payment==='demo_verified',latest=order.payment_attempts?.at(-1);
 const shown=result??latest;
 if(paid)return <section className="checkout-section" id="checkout"><h2>Demo payment confirmed.</h2><p role="status">{naira(order.total_minor)} simulated · No money was collected.</p>{latest&&<small>Demo reference: {latest.id}</small>}<p>{order.stage==='awaiting_purchase'?'Your sample order is in the purchase queue.':'Your sample payment is recorded.'} Follow progress in the timeline below.</p><a className="button" href="#order-progress">View order tracking</a></section>;
 if(order.stage!=='awaiting_payment')return null;
 return <section className="checkout-section" id="checkout"><h2>Ready for checkout?</h2><p>Try the payment flow with sample results. No card or bank details are needed, and no money will move.</p>
 {shown&&shown.quote_revision===order.quote_revision&&<p role="status" className="notice">{shown.outcome==='failure'?'Demo payment failed. You have not been charged. Try again when ready.':'Demo checkout cancelled. You have not been charged.'}</p>}
 {order.issue?<p className="notice">Checkout is paused while the team resolves the order delay.</p>:!reviewing?<button onClick={()=>{setReviewing(true);setError('');setResult(null)}}>Review demo checkout</button>:<form onSubmit={e=>void submit(e)}>
 <h3>Review your order</h3><CartItems items={order.items}/><ShippingBreakdown shipping={order.shipping}/><p>{order.product} · {order.variation} · Quantity {order.quantity}</p><div className="row"><span>Total in NGN</span><strong>{naira(order.total_minor)}</strong></div><small>Accepted quotation version {order.quote_revision}. This amount comes from your saved quotation.</small><h3>Deliver to</h3><p>{order.address}</p><p><a href={`/quote/${order.quote_id}`}>Review the full quotation</a></p><p className="field-help">This address comes from your accepted quotation. If it needs a correction, leave checkout pending. Address changes are not available in this demo.</p>
 <label htmlFor="demo-outcome">Simulated payment result</label><select id="demo-outcome" value={outcome} disabled={busy||Boolean(pending.current)} onChange={e=>setOutcome(e.target.value)}><option value="success">Success</option><option value="failure">Failure</option><option value="cancelled">Cancelled</option></select><p className="field-help">Only success moves this sample order into the purchase queue. Failure or cancellation leaves it awaiting payment.</p>
 <p className="error" role="alert">{error}</p><div className="account-actions"><button disabled={busy}>{busy?'Simulating…':pending.current?'Retry same demo attempt':'Simulate payment result'}</button><button type="button" className="text-button" disabled={busy||Boolean(pending.current)} onClick={()=>setReviewing(false)}>Back to order</button></div>
 </form>}
 </section>;
}

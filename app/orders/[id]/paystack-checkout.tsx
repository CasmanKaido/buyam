'use client';
import {useCallback,useEffect,useState} from 'react';
import type {DemoOrder} from '../../../lib/order-workflow';
import {naira} from '../../components/quote-history';
type Receipt={reference:string;quote_revision:number;status:string};
export default function PaystackCheckout({order}:{order:DemoOrder}){
 const [payment,setPayment]=useState<Receipt|null>(null),[configured,setConfigured]=useState(false),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{const r=await fetch(`/api/v1/payments/paystack?order=${order.id}`,{cache:'no-store'});const data=await r.json();if(!r.ok)throw new Error(data.error);setConfigured(data.configured);setPayment(data.payment?.quote_revision===order.quote_revision?data.payment:null);setReady(true)},[order.id,order.quote_revision]);
 useEffect(()=>{void load().catch(e=>setError(e.message))},[load]);
 async function run(verify=false){setBusy(true);setError('');try{
  const r=await fetch('/api/v1/payments/paystack',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(verify?{action:'verify',reference:payment?.reference}:{order:order.id,version:order.version,revision:order.quote_revision})});const data=await r.json();if(!r.ok)throw new Error(data.error);
  if(data.url){const url=new URL(data.url);if(url.protocol!=='https:'||url.hostname!=='checkout.paystack.com')throw new Error('Invalid checkout link');window.location.assign(url.href);return}
  await load();
 }catch(e){setError(e instanceof Error?e.message:'Checkout could not be opened.')}finally{setBusy(false)}}

 async function testOperations(){setBusy(true);setError('');try{const r=await fetch('/api/v1/test-orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'start',order:order.id})});const data=await r.json();if(!r.ok)throw new Error(data.error);window.location.assign(`/test-orders/${data.id}`)}catch(e){setError(e instanceof Error?e.message:'The test journey could not be opened.')}finally{setBusy(false)}}
 if(order.stage!=='awaiting_payment'||order.payment!=='not_started')return null;
 return <section id="checkout" className="checkout-section"><h2>{payment?.status==='success'?'Paystack test completed':'Paystack checkout'}</h2>
 <p>Sandbox only. No real money moves, and this test does not start purchasing.</p><p><strong>{naira(order.total_minor)}</strong> · Quotation version {order.quote_revision}</p>
 {payment?.status==='success'?<><p role="status">Test payment verified with Paystack. Your order remains unpaid until live payments are enabled.</p><button disabled={busy} onClick={()=>void testOperations()}>Open test order journey</button><p>Try purchase, warehouse and delivery updates in a separate test workspace.</p></>:payment?.status==='review_required'?<p role="alert">This test result needs team review. Another checkout is paused.</p>:configured?<><button disabled={busy||!ready||payment?.status==='initializing'||Boolean(order.issue)||Boolean(order.cancellations?.some(row=>row.status==='pending'))} onClick={()=>void run()}>{busy?'Checking…':payment?.status==='pending'?'Resume Paystack test':'Continue to Paystack test'}</button>{payment&&['pending','initializing'].includes(payment.status)&&<button className="text-button" disabled={busy} onClick={()=>void run(true)}>Check payment status</button>}</>:ready?<p>Checkout is not available yet. Your accepted order is saved.</p>:<p>Checking checkout availability…</p>}
 {payment&&<small>Test reference: {payment.reference}</small>}{error&&<p role="alert" className="error">{error}</p>}</section>;
}

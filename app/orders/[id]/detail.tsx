'use client';
import {DeliveryDetails} from '../../components/delivery-details';
import {ShippingBreakdown} from '../../components/shipping-breakdown';
import type {ShippingSnapshot} from '../../../lib/shipping';
import { CartItems } from '../../components/cart-items';
import { useEffect, useState } from 'react';
import { stageLabel, type DemoOrder } from '../../../lib/order-workflow';
import { OrderTimeline } from '../../components/order-timeline';
import { naira } from '../../components/quote-history';
import Cancellation from './cancellation';
import Checkout from './checkout';
import PaystackCheckout from './paystack-checkout';
export default function OrderDetail({initial,demo=false,sandbox=false}:{initial:DemoOrder;demo?:boolean;sandbox?:boolean}) {
 const [order,setOrder]=useState(initial),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  async function load(){try{const response=await fetch(`${sandbox?'/api/v1/test-orders':'/api/v1/orders'}?id=${initial.id}`,{cache:'no-store'});const data=await response.json();if(!response.ok)throw new Error(data.error);if(active){setOrder(current=>data.version>=current.version?data:current);setError('')}}catch(e){if(active)setError(e instanceof Error?e.message:'Unable to refresh order')}}
  const refresh=()=>{if(!document.hidden&&navigator.onLine)void load()};
  const interval=setInterval(refresh,10000);document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);
  return()=>{active=false;clearInterval(interval);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh)};
 },[initial.id,sandbox]);
 return <><a href="/account">Back to your account</a><h1>{sandbox?'Your test order journey':'Your order journey.'}</h1>{sandbox&&<p className="notice">Test journey · All purchases, shipments and refunds here are simulated. Your real order remains unpaid.</p>}<p className="error" role="alert">{error}</p>
 <div className="grid"><article className="card"><span className="badge">{stageLabel[order.stage]}</span><h2>{order.product}</h2><p>{order.variation} · Quantity {order.quantity}</p><small>Order reference: {order.id}</small><CartItems items={order.items}/><ShippingBreakdown shipping={order.shipping}/>
 {order.payment==='not_started'&&order.stage!=='cancelled'&&<p className="notice">{order.stage==='awaiting_acceptance'?'Your quotation changed. Review and accept the latest version before continuing.':demo?'Your quotation is accepted. You can try demo checkout below. No real money moves.':'Your quotation is accepted. Only sandbox checkout is available; no real payment is due.'}</p>}
 {order.sample_paid&&<p className="notice">Sample paid order · Payment is simulated so you can explore shipping. No funds were collected.</p>}
 {order.fulfillment_hold&&order.stage!=='cancelled'&&<p className="notice" role="status">Your order is paused for team review. Check the latest update below; the team will post a resolution before continuing.</p>}
 {order.issue&&order.stage!=='cancelled'&&<section className="order-delay" role="status"><h3>Delivery update</h3><p>{order.issue}</p><p>The team will post another update when this is resolved.</p></section>}
 {order.tracking_number&&<section className="tracking-details"><h3>Tracking</h3><dl><div><dt>Carrier</dt><dd>{order.carrier}</dd></div><div><dt>Tracking number</dt><dd>{order.tracking_number}</dd></div></dl></section>}
 {demo&&order.stage!=='cancelled'&&!order.cancellations?.some(row=>row.status==='pending')&&<Checkout order={order} onUpdate={incoming=>setOrder(current=>incoming.version>=current.version?incoming:current)}/>}{!demo&&!sandbox&&<PaystackCheckout order={order}/>}<Cancellation sandbox={sandbox} demo={demo||sandbox} order={order} onUpdate={incoming=>setOrder(current=>incoming.version>=current.version?incoming:current)}/><div id="order-progress"><OrderTimeline order={order}/></div></article>
 <aside className="card quote-next"><h2>Order details</h2><div className="row"><span>Accepted quotation</span><strong>{naira(order.total_minor)}</strong></div><p>Quotation version {order.quote_revision}</p><h3>Delivery address</h3><DeliveryDetails delivery={order.delivery} address={order.address}/><p><a href={`/quote/${order.quote_id}`}>View quotation and history</a></p>{demo&&<p><a href="/admin/orders">Manage sample shipment as staff</a></p>}<p className="field-help">Updates refresh every 10 seconds while this page is visible. {demo?'All shipment details are sample data.':'Updates come from the BuyAm team.'}</p></aside></div></>;
}

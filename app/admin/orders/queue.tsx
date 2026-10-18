'use client';
import {useRecordPage} from '../../components/use-record-page';
import {RecordPager} from '../../components/record-pager';
import {DeliveryDetails} from '../../components/delivery-details';
import { CartItems } from '../../components/cart-items';
import { useState } from 'react';
import { shippingStages, stageLabel, type DemoOrder, type ShippingStage } from '../../../lib/order-workflow';
import { CancellationHistory } from '../../components/cancellation-history';
import { orderQueues, queueNames, needsAttention, nextOrderAction, type OrderQueueName } from '../../../lib/staff-queues';
import { naira } from '../../components/quote-history';
function UpdateForm({order,busy,submit,demo}:{demo:boolean;order:DemoOrder;busy:boolean;submit:(e:React.FormEvent<HTMLFormElement>,order:DemoOrder)=>void}) {
 const index=shippingStages.indexOf(order.stage as ShippingStage),next=index>=0?shippingStages[index+1]:undefined;
 const review=order.operations?.reviews.find(row=>!row.resolved_at);
 const pendingCancellation=order.cancellations?.some(row=>row.status==='pending'),cancelled=order.stage==='cancelled';
 const canAdvance=order.payment==='demo_verified'&&!order.issue&&!review&&!pendingCancellation&&!cancelled&&Boolean(next);
 const [action,setAction]=useState(nextOrderAction(order,demo).action);
 const tracking=action==='tracking'||(action==='advance'&&next==='shipped');
 return <form onSubmit={e=>submit(e,order)}>
 <label htmlFor={`${order.id}-action`}>Update type</label><select id={`${order.id}-action`} name="action" required value={action} onChange={e=>setAction(e.target.value)}>
 {pendingCancellation&&<option value="" disabled>Choose a cancellation decision</option>}
 {canAdvance&&<option value="advance">Mark as {stageLabel[next!].toLowerCase()}</option>}<option value="note">Add customer-facing note</option>
 {!order.issue&&order.stage!=='delivered'&&!cancelled&&<option value="delay">Report a delay</option>}{order.issue&&!cancelled&&<option value="resolve">Resolve delay</option>}
 {['shipped','arrived_nigeria','out_for_delivery','delivered'].includes(order.stage)&&<option value="tracking">Update carrier or tracking number</option>}
 {order.payment==='demo_verified'&&order.stage!=='delivered'&&!cancelled&&!review&&<option value="flag_review">Pause for item or cost review</option>}{review&&!cancelled&&<option value="resolve_review">Resolve operations review</option>}
 {pendingCancellation&&<><option value="approve_cancellation">Approve cancellation</option><option value="reject_cancellation">Decline cancellation</option></>}{order.refund?.status==='pending'&&<option value="simulate_refund">Simulate full refund</option>}
 </select><input type="hidden" name="nextStage" value={next??''}/>
 {action==='advance'&&next==='purchased'&&<div className="two"><div><label htmlFor={`${order.id}-store`}>Store order reference</label><input id={`${order.id}-store`} name="storeReference" required minLength={3} maxLength={100}/></div><div><label htmlFor={`${order.id}-purchase`}>Actual purchase cost (USD)</label><input id={`${order.id}-purchase`} name="purchaseCost" type="number" min="0.01" max="1000000" step="0.01" required/></div></div>}
 {action==='advance'&&next==='us_warehouse'&&<div className="two"><div><label htmlFor={`${order.id}-receipt`}>Warehouse receipt reference</label><input id={`${order.id}-receipt`} name="warehouseReference" required minLength={3} maxLength={100}/></div><div><label htmlFor={`${order.id}-weight`}>Package weight (kg)</label><input id={`${order.id}-weight`} name="weightKg" type="number" min="0.001" max="1000" step="0.001" required/></div></div>}
 {action==='advance'&&next==='shipped'&&<><label htmlFor={`${order.id}-shipping`}>Actual shipping cost (USD)</label><input id={`${order.id}-shipping`} name="shippingCost" type="number" min="0" max="1000000" step="0.01" required/></>}
 {action==='flag_review'&&<><label htmlFor={`${order.id}-reason`}>Review reason</label><select id={`${order.id}-reason`} name="reviewKind"><option value="unavailable">Item unavailable</option><option value="cost_change">Cost changed</option></select></>}
 {['flag_review','resolve_review'].includes(action)&&<><label htmlFor={`${order.id}-internal`}>{action==='flag_review'?'Staff review details':'Staff resolution'}</label><textarea id={`${order.id}-internal`} name="reviewDetails" required minLength={5} maxLength={2000}/><p className="field-help">Staff only. Record the decision and any customer agreement. This does not change the accepted price or issue a refund.</p></>}
 {tracking&&<div className="two"><div><label htmlFor={`${order.id}-carrier`}>Carrier</label><input id={`${order.id}-carrier`} name="carrier" required minLength={2} maxLength={100} defaultValue={order.carrier} placeholder="Sample carrier"/></div><div><label htmlFor={`${order.id}-tracking`}>Tracking number</label><input id={`${order.id}-tracking`} name="tracking" required minLength={3} maxLength={100} defaultValue={order.tracking_number} placeholder="DEMO-NG-1001"/></div></div>}
 {action==='simulate_refund'&&<p className="notice">Simulate a full refund of {naira(order.total_minor)}. No real funds move; repeat refunds are blocked.</p>}
 <label htmlFor={`${order.id}-note`}>{['approve_cancellation','reject_cancellation'].includes(action)?'Customer-facing decision':'Customer-facing update'}</label><textarea id={`${order.id}-note`} name="note" required minLength={5} maxLength={2000} placeholder="Describe what happened and what the customer should expect."/>
 <button disabled={busy}>{busy?'Saving…':'Save order update'}</button></form>;
}
function OperationsRecord({order}:{order:DemoOrder}) {
 const ops=order.operations;
 const usd=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
 return <details className="operations-record"><summary>Staff purchase & warehouse records</summary><p>Internal records · Costs cover the full order in USD and do not change the customer’s accepted total.</p>
 <dl><dt>Store purchase</dt><dd>{ops?.purchase?`${ops.purchase.reference} · ${usd(ops.purchase.cost_usd_cents)}`:'Not recorded'}</dd><dt>Warehouse receipt</dt><dd>{ops?.warehouse?`${ops.warehouse.reference} · ${ops.warehouse.weight_grams/1000} kg`:'Not recorded'}</dd><dt>Actual shipping cost</dt><dd>{ops?.shipping?usd(ops.shipping.cost_usd_cents):'Not recorded'}</dd></dl>
 {ops?.reviews.map(review=><section key={review.id}><h3>{review.kind==='unavailable'?'Item unavailable':'Cost change'} · {review.resolved_at?'Resolved':order.stage==='cancelled'?'Closed by cancellation':'Open'}</h3><p>{review.details}</p><small>Opened {new Date(review.opened_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})}</small>{review.resolution&&<><p>Resolution: {review.resolution}</p><small>Resolved {new Date(review.resolved_at!).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})}</small></>}</section>)}
 </details>;
}
export default function OrderQueue({initialQueue='all',initialSearch='',demo=false,sandbox=false}:{initialQueue?:OrderQueueName;initialSearch?:string;demo?:boolean;sandbox?:boolean}) {
 const endpoint=sandbox?'/api/v1/test-orders':'/api/v1/orders';
 const [queue,setQueue]=useState(initialQueue),[search,setSearch]=useState(initialSearch),[status,setStatus]=useState('all'),[attention,setAttention]=useState(false);
 const browser=useRecordPage<DemoOrder>(endpoint,{scope:'staff',queue,search,status,attention:String(attention)}),orders=browser.rows,load=browser.refresh;
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function save(e:React.FormEvent<HTMLFormElement>,order:DemoOrder) {
  e.preventDefault();setBusy(true);setError('');setMessage('');const form=e.currentTarget;
  try{const fields=Object.fromEntries(new FormData(form));const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,id:order.id,expectedVersion:order.version})});const data=await response.json();if(!response.ok)throw new Error(data.error);await load();setMessage('Order updated. The customer’s tracking page will show the update.');form.reset()}
  catch(e){setError(e instanceof Error?e.message:'Unable to save update')}
  finally{setBusy(false)}
 }
 const visible=orders;
 return <div className="focused-dashboard staff-orders">
 <div className="dashboard-heading"><div><h1>{sandbox?'Test order operations':'Orders'}</h1><p>Purchases, shipping and customer decisions.</p></div><button className="text-button" disabled={busy} onClick={()=>{setBusy(true);setError('');setMessage('');void load().catch(e=>setError(e.message)).finally(()=>setBusy(false))}}>Refresh</button></div>
 {sandbox?<p className="notice">Test workspace · Saved purchase and shipping records are simulations. No real money, store purchase or shipment occurs.</p>:!demo&&<a href="/admin/test-orders">Open test order operations</a>}
 <section className="queue-tools" aria-label="Find orders"><div className="queue-filters"><div><label htmlFor="order-search">Search orders</label><input id="order-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Item, tracking or reference"/></div><div><label htmlFor="order-queue">Work queue</label><select id="order-queue" value={queue} onChange={e=>{const name=e.target.value as OrderQueueName;setQueue(name);setStatus('all');const url=new URL(window.location.href);url.searchParams.set('queue',name);window.history.replaceState(null,'',url)}}>{orderQueues.map(name=><option key={name} value={name}>{queueNames[name]} ({browser.counts[name]??0})</option>)}</select></div></div>
 <details className="advanced-filters"><summary>More filters{status!=='all'||attention?' · active':''}</summary><label htmlFor="order-status">Order status</label><select id="order-status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="refund_pending">Refund pending</option><option value="refund_simulated">Refund simulated</option>{Object.entries(stageLabel).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><label className="queue-check"><input type="checkbox" checked={attention} onChange={e=>setAttention(e.target.checked)}/> Needs attention ({browser.counts.attention??0})</label></details>
 <div className="filter-summary"><p role="status">{busy||browser.loading?'Loading orders…':`${browser.total} matching orders`}</p>{(search||status!=='all'||attention||queue!=='all')&&<button className="text-button" onClick={()=>{setSearch('');setStatus('all');setAttention(false);setQueue('all');window.history.replaceState(null,'',sandbox?'/admin/test-orders':'/admin/orders')}}>Clear filters</button>}</div></section>{browser.error&&<p className="error" role="alert">{browser.error} <button className="text-button" onClick={()=>void load().catch(()=>{})}>Retry</button></p>}{error&&<p role="alert" className="error">{error}</p>}{message&&<p role="status">{message}</p>}

 {!busy&&!browser.loading&&!error&&!browser.error&&!orders.length&&<p>No orders match these filters. Clear filters to see all orders.</p>}
 {!busy&&!error&&orders.length>0&&!visible.length&&<section className="queue-empty"><h2>No orders match these filters.</h2><p>Try another queue, clear the search or turn off Needs attention.</p></section>}
 <RecordPager page={browser.page} pages={browser.pages} total={browser.total} busy={busy||browser.loading} onPage={browser.setPage}/>
 {visible.map(order=><article className="compact-request compact-order" key={order.id}><details><summary className="request-summary"><span><strong>{order.product}</strong><small>{needsAttention(order)?'Needs attention · ':''}{nextOrderAction(order,demo).label}</small></span><span className="order-row-status"><span className="badge">{stageLabel[order.stage]}</span><small>{naira(order.total_minor)}</small></span></summary><div className="request-body"><p>Quantity {order.quantity} · Quote version {order.quote_revision}</p><a href={`${sandbox?'/test-orders':'/orders'}/${order.id}`}>Open customer tracking</a><CartItems items={order.items}/><h3>Delivery contact</h3><DeliveryDetails delivery={order.delivery} address={order.address}/>

 {order.stage==='cancelled'?<p className="notice">Cancelled. Purchasing and shipping are stopped.</p>:order.payment==='not_started'?<p className="notice">{order.stage==='awaiting_acceptance'?'The customer must accept the revised quotation.':'Payment pending. Purchasing is blocked because payments are not connected.'}</p>:<p className="notice">Sample paid order · No money was collected. Use this order to test shipment updates.</p>}
 {order.issue&&<p className="order-delay">Active delay: {order.issue}</p>}{order.tracking_number&&<p>{order.carrier} · Tracking: {order.tracking_number}</p>}
 {order.stage!=='cancelled'&&order.operations?.reviews.some(review=>!review.resolved_at)&&<p className="notice">Operations review open. Resolve the item or cost issue before advancing this order.</p>}
 <section className="queue-next"><h3>Next: {nextOrderAction(order,demo).label}</h3><p>{nextOrderAction(order,demo).detail}</p></section><CancellationHistory order={order}/><OperationsRecord order={order}/><details className="queue-editor"><summary>Open order controls</summary><UpdateForm key={`${order.id}-${order.version}`} order={order} busy={busy} demo={demo} submit={(e,q)=>void save(e,q)}/></details></div></details></article>)}
 <p className="field-help">{sandbox?'Test records are separate from real orders and financial reporting.':demo?'Demo only · No real purchases, payments or shipments.':'Live payments are disabled. Unpaid orders cannot enter purchasing.'}</p></div>;
}

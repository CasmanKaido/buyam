'use client';
import { useState } from 'react';
import { type DemoOrder } from '../../../lib/order-workflow';
import { CancellationHistory } from '../../components/cancellation-history';
export default function Cancellation({order,onUpdate,demo=false,sandbox=false}:{demo?:boolean;sandbox?:boolean;order:DemoOrder;onUpdate:(order:DemoOrder)=>void}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const eligible=!['cancelled','delivered'].includes(order.stage)&&!order.cancellations?.some(row=>row.status==='pending');
 async function request(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setError('');const form=e.currentTarget;
  try{const response=await fetch(sandbox?'/api/v1/test-orders':'/api/v1/orders/cancellations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...(sandbox?{action:'request_cancellation'}:{}),id:order.id,expectedVersion:order.version,reason:new FormData(form).get('reason')})});const data=await response.json();if(!response.ok)throw new Error(data.error);onUpdate(data);form.reset()}
  catch(e){setError(e instanceof Error?e.message:'Unable to request cancellation. Refresh and try again.')}
  finally{setBusy(false)}
 }
 return <><CancellationHistory order={order}/>{eligible&&<details className="cancellation-section"><summary>Request cancellation</summary><p>The team will review your request. This pauses fulfilment; approval is not automatic. {demo?'Any refund in this demo is simulated.':'No refund is due for an unpaid order.'}</p><form onSubmit={e=>void request(e)}><label htmlFor="cancel-reason">Why would you like to cancel?</label><textarea id="cancel-reason" name="reason" required minLength={5} maxLength={2000}/><p className="error" role="alert">{error}</p><button disabled={busy}>{busy?'Sending request…':'Send cancellation request'}</button></form></details>}{order.stage==='delivered'&&<p className="field-help">This sample order is delivered. Returns and post-delivery refunds are not available in this demo.</p>}</>;
}

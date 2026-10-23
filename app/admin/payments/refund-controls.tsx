'use client';
import {useState} from 'react';
import type {refundResponse} from '../../../lib/refunds';
type Receipt=ReturnType<typeof refundResponse>;
const details={
 uncertain:'The request may have reached Paystack. Check its status; this will not send another refund.',
 pending:'Paystack has queued this TEST refund.',
 processing:'Paystack is processing this TEST refund.',
 'needs-attention':'Paystack needs more information. Review this TEST refund in the Paystack dashboard.',
 failed:'Paystack reports this TEST refund failed. Review it in the dashboard before taking further action.',
 processed:'Paystack confirmed this TEST refund was processed.'
};
export function RefundControls({run,initial}:{run:string;initial:Receipt|null}){
 const [receipt,setReceipt]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState(''),[blocked,setBlocked]=useState(false);
 async function act(){
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/v1/payments/paystack/refunds',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(receipt?{action:'check',id:receipt.id}:{action:'start',run})});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Refund status could not be loaded.');setReceipt(result);
  }catch{
   // The POST may have succeeded even if its response was lost. Recover the saved
   // reservation with a read; never assume a failed response means no refund.
   try{
    const response=await fetch(`/api/v1/payments/paystack/refunds?scope=owner&run=${encodeURIComponent(run)}`,{cache:'no-store'});
    if(!response.ok)throw new Error();const rows=await response.json();if(rows[0])setReceipt(rows[0]);
    setError('The request could not be confirmed. Check the saved status before continuing.');
   }catch{setBlocked(true);setError('Saved status is unavailable. Reload this page before continuing.');}
  }finally{setBusy(false);}
 }
 return <div className="test-refund-controls">
  <strong>Full TEST refund</strong>
  <p>{receipt?details[receipt.status]:'Cancellation is approved. The owner can request the full sandbox payment back through Paystack.'} No real money moves.</p>
  {receipt?.checked_at&&<small>Last checked: {new Date(receipt.checked_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})} (Lagos).</small>}
  {receipt?.status!=='processed'&&!blocked&&<p><button type="button" onClick={act} disabled={busy}>{busy?'Checking…':receipt?'Check TEST refund status':'Request full TEST refund'}</button></p>}
  {blocked&&<p><a href="">Reload payment status</a></p>}
  {error&&<p role="alert" className="error">{error}</p>}
 </div>;
}

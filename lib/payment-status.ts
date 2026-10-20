export const paymentStatuses=['pending','success','failed','needs_review'] as const;
export type PaymentStatusQuery={page:number;status:'all'|typeof paymentStatuses[number];order:string};
export const paymentStatusFields='reference,order_id,quote_revision,amount_minor,currency,status,provider_status,verified_at,created_at,recheck_attempts,recheck_next_at,recheck_last_at,recheck_lease_until,recheck_stopped,recheck_result';
export type PaymentStatusRow={reference:string;order_id:string;quote_revision:number;amount_minor:number;currency:string;status:string;provider_status:string|null;verified_at:string|null;created_at:string;recheck_attempts:number;recheck_next_at:string;recheck_last_at:string|null;recheck_lease_until:string|null;recheck_stopped:boolean;recheck_result:string|null};
export function paymentStatusQuery(params:URLSearchParams):PaymentStatusQuery{
 const page=params.get('page')??'1',status=params.get('status')??'all',order=(params.get('order')??'').trim();
 if(!/^[1-9]\d{0,5}$/.test(page)||Number(page)>100000)throw new Error('Choose a valid page.');
 if(status!=='all'&&!paymentStatuses.includes(status as typeof paymentStatuses[number]))throw new Error('Choose a valid payment status.');
 if(order&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(order))throw new Error('Enter the full order ID, or clear it to see all payments.');
 return {page:Number(page),status:status as PaymentStatusQuery['status'],order:order.toLowerCase()};
}
export function paymentStatusRow(row:PaymentStatusRow):PaymentStatusRow{
 const projected=Object.fromEntries(paymentStatusFields.split(',').map(key=>[key,(row as unknown as Record<string,unknown>)[key]])) as PaymentStatusRow;
 projected.provider_status=['success','failed','abandoned','reversed','pending','ongoing','processing','queued'].includes(row.provider_status??'')?row.provider_status:null;
 projected.recheck_result=['verified','provider_unavailable','retry_limit'].includes(row.recheck_result??'')?row.recheck_result:null;
 return projected;
}
export function paymentSummary(row:PaymentStatusRow,now:number){
 if(row.status==='success')return {label:'Confirmed · TEST',detail:'Paystack confirmed this sandbox payment. The real order remains unpaid.'};
 if(row.status==='review_required')return {label:'Needs review',detail:'The provider result does not match the saved checkout or current order. Check Paystack and the order before taking action.'};
 if(row.status==='failed')return {label:'Failed',detail:row.verified_at?'Paystack reported a failed, abandoned or reversed payment.':'Checkout initialization failed. No successful payment has been confirmed.'};
 if(row.recheck_stopped)return {label:'Needs review',detail:'Automatic checks reached their limit. Check Paystack before asking the customer to pay again. No failure has been confirmed.'};
 if(row.recheck_lease_until&&Date.parse(row.recheck_lease_until)>now)return {label:'Checking',detail:'A recovery worker is checking Paystack. Refresh for the result.'};
 return {label:'Pending',detail:row.recheck_result==='provider_unavailable'?'Paystack verification was unavailable. This payment remains unconfirmed and is eligible for another check.':'Waiting for Paystack confirmation. Eligible payments are checked by the scheduled recovery worker.'};
}

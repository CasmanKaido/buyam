import { type DemoOrder } from '../../lib/order-workflow';
import { naira } from './quote-history';
export function CancellationHistory({order}:{order:DemoOrder}) {
 if(!order.cancellations?.length)return null;
 return <section className="cancellation-section"><h2>Cancellation & refund</h2>{order.cancellations.map(row=><div key={row.id}><h3>{row.status==='pending'?'Cancellation requested':row.status==='approved'?'Cancellation approved':'Cancellation declined'}</h3><p>{row.reason}</p><small>Requested {new Date(row.requested_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})}</small>{row.decision&&<><p>Team decision: {row.decision}</p><small>Decision recorded {new Date(row.decided_at!).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})}</small></>}{row.status==='pending'&&<p role="status">Fulfilment and demo checkout are paused while the team reviews your request. Cancellation is not yet approved.</p>}</div>)}
 {order.stage==='cancelled'&&(order.refund?<><h3>{order.refund.status==='pending'?'Full simulated refund pending':'Demo refund simulated'}</h3><p>{naira(order.refund.amount_minor)} · Full simulated refund. No real money was collected or returned.</p>{order.refund.reference&&<small>Reference: {order.refund.reference}</small>}</>:<p>No refund is needed: no payment was recorded.</p>)}
 </section>;
}

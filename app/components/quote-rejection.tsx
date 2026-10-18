import type { QuoteRejection } from '../../lib/quote-workflow';
export function RejectionNotice({decision,customer=false}:{decision:QuoteRejection;customer?:boolean}) {
 return <section className="quote-decision"><h3>Why this request was declined</h3><p className="decision-message">{decision.reason}</p><small>Decision recorded {new Date(decision.at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})} (Lagos)</small><p>This request is closed. No order was created.</p>{customer&&<a className="button" href="/">Request another item</a>}</section>;
}

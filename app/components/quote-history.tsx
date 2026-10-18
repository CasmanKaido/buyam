import {quoteMoney} from '../../lib/domain';
import {ShippingBreakdown} from './shipping-breakdown';
import type { QuoteMessage, QuoteRevision } from '../../lib/quote-workflow';
export const naira = (minor: number) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(minor/100);
export function Conversation({messages}:{messages:QuoteMessage[]}) {
  if (!messages.length) return null;
  return <section className="quote-conversation"><h3>Request details</h3><ol>{messages.map(message=><li key={message.id}><div><strong>{message.role==='staff'?'BuyAm team':'Customer'}</strong><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString()}</time></div><p>{message.text}</p></li>)}</ol></section>;
}
export function PriceHistory({revisions,current}:{revisions:QuoteRevision[];current:number}) {
  if (!revisions.length) return null;
  return <details className="price-history"><summary>Quotation history · {revisions.length} {revisions.length===1?'version':'versions'}</summary><ol>{revisions.slice().reverse().map(row=><li key={row.revision}><div className="row"><strong>Version {row.revision}{row.revision===current?' · Current':' · Replaced'}</strong><strong>{naira(row.total_minor)}</strong></div><p>{row.reason}</p><small>Issued {new Date(row.approved_at).toLocaleString()} · ₦{row.fx} / $1</small>{row.accepted_at&&<p className="field-help">Accepted {new Date(row.accepted_at).toLocaleString()}{row.superseded_at?' · Later versions require separate acceptance.':''}</p>}<details><summary>View this version’s breakdown</summary><ShippingBreakdown shipping={row.shipping}/>{Object.entries(quoteMoney(row.breakdown,row.fx,row.total_minor).rows).map(([key,value])=><div className="row" key={key}><span>{({product:'Product',usDelivery:'US delivery',international:'International shipping',customs:'Customs',localDelivery:'Nigerian delivery',service:'Service fee'} as Record<string,string>)[key]}</span><span>{naira(value)}</span></div>)}</details></li>)}</ol></details>;
}

import { notFound, redirect } from 'next/navigation';
import { currentUser, requireOwner } from '../../../lib/auth';
import { isDemo, demoStaff } from '../../../lib/demo-config';
import { withWorkflowStore } from '../../../lib/workflow-store';
import { ownerOverview, type CostPair } from '../../../lib/owner-overview';
import { stageLabel } from '../../../lib/order-workflow';
import { Icon } from '../../components/ui-icon';
import type { ShippingSettings } from '../../../lib/shipping';
import type { DemoOrder } from '../../../lib/order-workflow';
import { naira } from '../../components/quote-history';

const usd=(cents:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const orderLink=(id:string)=>`/admin/orders?search=${encodeURIComponent(id)}`;
function Difference({value}:{value:number|null}) {
 return <span>{value===null?'Not comparable':value===0?'Matches quote':`${usd(Math.abs(value))} ${value>0?'over':'under'} quote`}</span>;
}
function Comparison({label,cost}:{label:string;cost:CostPair}) {
 return <div className="owner-cost-pair"><dt>{label}</dt><dd><span>Quoted <strong>{cost.quoted===null?'Unavailable':usd(cost.quoted)}</strong></span><span>Recorded <strong>{cost.actual===null?'Not recorded':usd(cost.actual)}</strong></span><Difference value={cost.difference}/></dd></div>;
}
export default async function OwnerOverview({searchParams}:{searchParams:Promise<{costs?:string;view?:string}>}) {
 const user=await currentUser();if(!user?.email_confirmed_at)redirect('/login?next=/admin/overview');
 try{await requireOwner()}catch{notFound()}
 const {costs,view:requestedView}=await searchParams;
 const view=requestedView==='activity'?'activity':requestedView==='costs'||costs?'costs':'work';
 const filter=['recorded','over'].includes(costs??'')?costs!:'all';
 let overview:ReturnType<typeof ownerOverview>,rate:ShippingSettings|null=null,recentOrders:DemoOrder[]=[],requests=0;
 try{const snapshot=await withWorkflowStore({staff:true},data=>({overview:ownerOverview(data.orders,data.quotes,data.staff_activity),rate:data.shipping_settings??null,recentOrders:[...data.orders].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,5),requests:data.quotes.filter(q=>q.status==='requested').length}));overview=snapshot.overview;rate=snapshot.rate;recentOrders=snapshot.recentOrders;requests=snapshot.requests;}
 catch{return <><h1>Overview unavailable.</h1><p role="alert">The records could not be loaded. Please try again.</p><a className="button" href="/admin/overview">Retry overview</a></>}
 const visibleCosts=overview.costs.filter(row=>filter==='all'||(filter==='recorded'?[row.purchase.actual,row.shipping.actual].some(value=>value!==null):[row.purchase.difference,row.shipping.difference].some(value=>value!==null&&value>0)));
 const at=new Date().toLocaleString('en-NG',{timeZone:'Africa/Lagos'});
 return <div className="owner-overview focused-dashboard">
  <div className="owner-heading"><div><h1>{view==='costs'?'Cost review':view==='activity'?'Staff activity':'Operations overview'}</h1><p>{view==='work'?'Requests, deliveries and exceptions in one place.':'USD costs and attributed staff actions.'}</p></div><a className="text-button" href={`/admin/overview?view=${view}${view==='costs'?`&costs=${filter}`:''}`}>Refresh</a></div>
  <p className="field-help">This overview is a recent-record preview. Open request and order queues to search all records.</p>
  <p className="field-help">Updated {at} (Lagos). {isDemo()?'Demo staff access.':'Owner access.'}</p>
  {view==='work'&&<div id="work" className={`overview-grid operations-grid ${overview.attention.length?'':'no-exceptions'}`}>
   {overview.attention.length>0&&<section className="dashboard-panel priority-panel"><div className="panel-title"><h2>Needs attention</h2><Icon name="bell"/></div><p className="priority-count">{overview.attention.length}<span>order{overview.attention.length===1?'':'s'} to review</span></p>
    {overview.attention.length?<ul className="priority-list">{overview.attention.slice(0,2).map(row=><li key={row.id}><div><strong>{row.product}</strong><p>{row.action}</p></div><a href={orderLink(row.id)}>Review order<Icon name="arrow-right" size={18}/></a></li>)}</ul>:<p>No pending cancellations, refunds or unresolved holds.</p>}
    {overview.refunds>0&&<p className="panel-caption">{naira(overview.refund_minor)} in full simulated refunds pending. No real funds move.</p>}
    <a className="panel-footer-link" href="/admin/orders">Open order workspace<Icon name="arrow-right" size={18}/></a>
   </section>}
   <section className="dashboard-panel queue-summary-panel"><div className="panel-title"><h2>Outstanding work</h2><Icon name="package"/></div><dl className="work-queue-list"><div><dt><a href="/admin">Requests to price</a></dt><dd>{requests}</dd></div><div><dt><a href="/admin/orders?queue=waiting">Awaiting customer</a></dt><dd>{overview.waiting}</dd></div><div><dt><a href="/admin/orders?queue=purchases">Purchase & warehouse</a></dt><dd>{overview.purchases}</dd></div><div><dt><a href="/admin/orders?queue=shipments">Shipping & delivery</a></dt><dd>{overview.shipments}</dd></div></dl><p className="panel-caption">{overview.active} active of {overview.total} orders. {overview.attention.length?'Paused orders remain in their stage queue.':'No order exceptions to review.'}</p></section>
   <section className="dashboard-panel rate-summary-panel"><div className="panel-title"><h2>Shipping rate</h2><Icon name="settings"/></div>{rate?<><p className="rate-value">${rate.rate_usd.toFixed(2)}<span>/ kg</span></p><p>{rate.method==='higher'?'Higher of actual or volumetric weight':'Actual package weight'}</p><dl className="rate-facts"><div><dt>Rounding</dt><dd>{rate.increment_kg} kg per unit</dd></div>{rate.method==='higher'&&<div><dt>Divisor</dt><dd>{rate.divisor}</dd></div>}</dl><p className="panel-caption">{isDemo()?'Illustrative demo rules':'Saved shipping rules'} · Version {rate.version}</p></>:<><p className="rate-value">Not set</p><p>Configure the per-kg rate before approving cart quotations.</p></>}<a className="panel-footer-link" href="/admin?view=rates">Manage shipping rules<Icon name="arrow-right" size={18}/></a></section>
   <section className="dashboard-panel recent-shopping-panel"><div className="panel-title"><h2>Recent orders</h2><a href="/admin/orders">View all<Icon name="arrow-up-right" size={16}/></a></div>{recentOrders.length?<div className="dashboard-table-wrap"><table className="dashboard-table"><thead><tr><th>Order</th><th>Stage</th><th>Accepted total</th><th><span className="sr-only">Details</span></th></tr></thead><tbody>{recentOrders.map(order=><tr key={order.id}><td><strong>{order.product}</strong><small>{order.quantity} unit{order.quantity===1?'':'s'} · Quote v{order.quote_revision}</small></td><td><span className="badge">{stageLabel[order.stage]}</span></td><td>{naira(order.total_minor)}</td><td><a href={orderLink(order.id)} aria-label={`Review ${order.product}`}><Icon name="arrow-up-right" size={18}/></a></td></tr>)}</tbody></table></div>:<p>Accepted quotations will create orders here. <a href="/admin">Review quote requests</a> to get started.</p>}</section>
   <section className="dashboard-panel updates-preview-panel"><div className="panel-title"><h2>Recent team updates</h2><a href="/admin/overview?view=activity">View all<Icon name="arrow-up-right" size={16}/></a></div>{overview.activity.length?<ul className="dashboard-feed">{overview.activity.slice(0,3).map(row=><li key={row.id}><a href={row.entity==='order'?orderLink(row.entity_id):`/quote/${row.entity_id}`}><span className="feed-dot"/><div><strong>{row.action}</strong><p>{row.product}</p><time dateTime={row.at}>{new Date(row.at).toLocaleDateString('en-NG',{timeZone:'Africa/Lagos',month:'short',day:'numeric'})}</time></div><Icon name="arrow-up-right" size={16}/></a></li>)}</ul>:<p>Staff actions will appear here after a quote approval or order update.</p>}</section>
  </div>}
  {view==='costs'&&<section id="costs" className="owner-section dashboard-panel"><h2>Quoted versus recorded costs</h2><p>Compare full-order product and international shipping costs in USD against the order’s accepted quotation version. US delivery, customs, Nigerian delivery and service fees are excluded. These differences do not measure profit or change customer totals.</p>
   <p className="owner-comparison-summary">Across all orders: {overview.compared} comparable cost entries · <Difference value={overview.compared?overview.cost_difference:null}/>. Missing records are excluded from the comparison.</p>
   <form className="owner-filter" action="/admin/overview" method="get"><input type="hidden" name="view" value="costs"/><div><label htmlFor="cost-filter">Show orders</label><select id="cost-filter" name="costs" defaultValue={filter}><option value="all">All orders</option><option value="recorded">With recorded costs</option><option value="over">Any cost over quote</option></select></div><button>Apply cost filter</button></form>
   {!visibleCosts.length&&<p role="status">{overview.total?'No orders match this cost filter. Choose All orders to see missing records.':'No orders yet. Accept a quotation to create one.'}</p>}
   <div className="owner-cost-list">{visibleCosts.map(row=><article key={row.order_id}><div className="owner-cost-title"><div><h3>{row.product}</h3><p>{stageLabel[row.stage]}</p></div><a href={orderLink(row.order_id)}>Review order records</a></div><dl><Comparison label="Product purchase" cost={row.purchase}/><Comparison label="International shipping" cost={row.shipping}/></dl></article>)}</div>
  </section>}
  {view==='activity'&&<section id="activity" className="owner-section dashboard-panel"><h2>Staff activity</h2><p>Showing {overview.activity.length} of {overview.activity_total} recorded staff actions, newest first (up to 50). Attribution starts with this feature; earlier activity was not backfilled. Customer actions and simulated checkout are excluded.</p>
   {!overview.activity.length?<p>No staff actions recorded yet. Approve a quotation or save an order update, then refresh this overview.</p>:<ol className="owner-activity">{overview.activity.map(row=><li key={row.id}><time dateTime={row.at}>{new Date(row.at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})}</time><div><strong>{row.action}</strong><p>{row.product}</p><small>By {row.actor_id===demoStaff.id?'Sample operations staff':row.actor_id} · Lagos time</small></div><a href={row.entity==='order'?orderLink(row.entity_id):`/quote/${row.entity_id}`}>Open {row.entity==='order'?'order':'quotation'}</a></li>)}</ol>}
  </section>}
 </div>;
}

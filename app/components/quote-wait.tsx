import { reviewClock, reviewTiming } from '../../lib/quote-review';
import { Icon } from './ui-icon';
export function QuoteWait({quote,now,disconnected=false,lastChecked,refreshing,onRefresh}:{quote:{created_at:string;review_started_at?:string;review_wait_seconds?:number};now:number;disconnected?:boolean;lastChecked:number|null;refreshing:boolean;onRefresh:()=>void}){
 const {durationSeconds,remainingSeconds}=reviewTiming(quote,now);
 const overdue=remainingSeconds===0;
 return <section className={`quotation-wait${overdue||disconnected?' is-paused':''}`} aria-label="Quote review progress">
  <div className="quote-wait-heading">{overdue||disconnected?<Icon name="clock" size={24}/>:<span className="quote-review-spinner" aria-hidden="true"/>}<h2>{disconnected?'Unable to check your quote':overdue?'Still awaiting review':'We’re preparing your quote'}</h2></div>
  <p className="quote-wait-explanation" role="status">{disconnected?'Your request is saved. We’ll check again when the connection returns.':overdue?`Review is taking longer than the ${durationSeconds/60}-minute estimate. Your quote isn’t ready yet.`:`We’re checking the item and delivery costs. Usually about ${durationSeconds/60} ${durationSeconds===60?'minute':'minutes'}.`}</p>
  {remainingSeconds!==null&&!overdue&&!disconnected&&<div className="quote-wait-clock"><strong role="timer" aria-live="off" aria-label="Estimated time remaining">{reviewClock(remainingSeconds)}</strong><span>estimated remaining</span></div>}
  <p className="quote-return-guidance">No need to keep this page open. Return to My quotes whenever you’re ready.</p>
  {(overdue||disconnected)&&<div className="quote-wait-actions"><button className="text-button" disabled={refreshing} onClick={onRefresh}>{refreshing?'Checking…':'Check for updates'}</button>{lastChecked!==null&&<span>Last checked <time dateTime={new Date(lastChecked).toISOString()}>{new Date(lastChecked).toLocaleTimeString('en-NG',{timeZone:'Africa/Lagos',hour:'numeric',minute:'2-digit'})} WAT</time></span>}</div>}
 </section>;
}

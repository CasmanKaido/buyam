'use client';
import {useEffect,useRef,useState} from 'react';
import type {CartItem} from '../../lib/shopping-cart';
import type {calculateEstimate} from '../../lib/estimate-pricing';
type Result=ReturnType<typeof calculateEstimate>|{status:'review_required';reason:string};
const money=(minor:number)=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(minor/100);
const labels={product:'Items',usDelivery:'US delivery allowance',international:'International shipping',customs:'Customs allowance',localDelivery:'Nigerian delivery allowance',service:'Service fee'};
export function CartEstimate({items,signedIn}:{items:CartItem[];signedIn:boolean}){
 const fingerprint=JSON.stringify(items),[result,setResult]=useState<{fingerprint:string;value:Result}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now());
 const generation=useRef(0),controller=useRef<AbortController|null>(null);
 useEffect(()=>{generation.current++;controller.current?.abort();setBusy(false);setError('');setResult(null);return()=>controller.current?.abort();},[fingerprint,signedIn]);
 useEffect(()=>{if(result?.value.status!=='estimated')return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[result]);
 async function estimate(){const key=++generation.current;controller.current?.abort();const abort=new AbortController();controller.current=abort;setBusy(true);setError('');try{
  const response=await fetch('/api/v1/products/estimate',{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({items})}),data=await response.json();if(key!==generation.current)return;if(!response.ok)throw new Error(data.error);setNow(Date.now());setResult({fingerprint,value:data});
 }catch(e){if(!abort.signal.aborted&&key===generation.current)setError(e instanceof Error?e.message:'Estimate unavailable. You can still request a quotation.');}finally{if(key===generation.current)setBusy(false);}}
 const current=result?.fingerprint===fingerprint?result.value:null,expired=current?.status==='estimated'&&Date.parse(current.expires_at)<=now;
 return <section aria-label="Delivered price estimate"><h3>Delivered estimate</h3>{current?.status==='estimated'&&!expired?<><p className="listing-price estimate-total"><strong>{money(current.total_minor)}</strong></p><details><summary>Estimate breakdown</summary>{Object.entries(labels).map(([key,label])=><div className="row" key={key}><span>{label}</span><span>{money(current.breakdown_minor[key as keyof typeof labels])}</span></div>)}</details><p>Estimate only · valid until {new Date(current.expires_at).toLocaleTimeString('en-NG',{timeZone:'Africa/Lagos'})} (Lagos). Staff confirms the final quote before payment.</p></>:current?.status==='review_required'?<p>{current.reason}</p>:<p>{expired?'This estimate expired. Check again for an updated estimate.':'Check an estimate using recent listing prices and matching verified package records.'}</p>}
 {current?.status==='estimated'&&!expired&&<p>₦{current.fx.toFixed(2)} per USD{current.fx_source&&<> · Reference rates by <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">ExchangeRate-API</a>, with BuyAm’s addition.</>}</p>}
 {!signedIn?<p><a href="/login?next=/">Sign in to check an estimate</a>. Your cart stays in this tab.</p>:<button type="button" className="text-button" disabled={busy} onClick={()=>void estimate()}>{busy?'Checking estimate…':current?'Check estimate again':'Check delivered estimate'}</button>}
 {error&&<p role="alert" className="error">{error} You can still request a quotation.</p>}</section>;
}

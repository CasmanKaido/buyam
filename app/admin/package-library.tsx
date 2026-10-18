'use client';
import {useCallback,useEffect,useState} from 'react';
import type {PackageProfile} from '../../lib/package-profile';
import type {CartItem} from '../../lib/shopping-cart';
export type PackageMatch={eligible:boolean;profile:PackageProfile|null;reusable:boolean};
export function usePackageMatches(quoteId:string,version:number){
 const [matches,setMatches]=useState<PackageMatch[]>([]),[error,setError]=useState('');
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{const response=await fetch(`/api/v1/admin/packages?quoteId=${quoteId}`,{signal,cache:'no-store'}),value=await response.json();if(!response.ok)throw new Error(value.error);if(!signal?.aborted){setMatches(value);setError('');}}
  catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Saved packages could not be loaded.');}
 },[quoteId,version]);
 useEffect(()=>{const controller=new AbortController();setMatches([]);void load(controller.signal);return()=>controller.abort();},[load]);
 return {matches,error,reload:()=>load()};
}
export function PackageLibrary({quoteId,version,items}:{quoteId:string;version:number;items:CartItem[]}){
 const {matches,error,reload}=usePackageMatches(quoteId,version),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);
 async function action(line:number,kind:'save'|'deactivate',form?:HTMLFormElement){
  setBusy(true);setMessage('');setFailed(false);
  const fields=form?new FormData(form):null;
  try{
   const response=await fetch('/api/v1/admin/packages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:kind,quoteId,quoteVersion:version,line,expectedVersion:matches[line]?.profile?.version??null,confirmed:fields?.get('standard')==='on',note:fields?.get('source')})});
   const result=await response.json();if(!response.ok)throw new Error(result.error);await reload();setMessage(kind==='save'?'Standard package saved for matching future requests.':'Saved package disabled for future reuse.');
  }catch(e){setFailed(true);setMessage(e instanceof Error?e.message:'Package could not be saved.');}finally{setBusy(false);}
 }
 return <details className="queue-editor"><summary>Reuse verified packages</summary><p>Save only the standard shipping package for one unit of this exact item and options. Saved measurements expire after 90 days. Prices are always checked separately.</p>
 {error&&<p className="error" role="alert">{error} <button type="button" className="text-button" onClick={()=>void reload()}>Retry</button></p>}
 {items.map((item,line)=><section key={item.id}><h3>{item.product}</h3><p>{item.variation||'Exact item options were not supplied; this item cannot be saved for reuse.'}</p>{matches[line]?.profile&&<p>{matches[line].reusable?'Available for reuse':'Not available for reuse'} · Record {matches[line].profile!.version} · expires {new Date(matches[line].profile!.expires_at).toLocaleDateString('en-NG',{timeZone:'Africa/Lagos'})}</p>}
 <form onSubmit={e=>{e.preventDefault();void action(line,'save',e.currentTarget);}}><label htmlFor={`${quoteId}-package-source-${line}`}>How were the package measurements verified?</label><textarea id={`${quoteId}-package-source-${line}`} name="source" minLength={10} maxLength={500} required placeholder="For example: measured the standard boxed unit at the warehouse."/>
 <label className="package-confirm"><input type="checkbox" name="standard" required/> This is the standard package for one unit, not a combined or custom shipment.</label>
 <button disabled={busy||!!error||!matches[line]?.eligible}>{busy?'Saving…':'Save standard package'}</button>{matches[line]?.profile?.active&&<button type="button" className="text-button" disabled={busy} onClick={()=>void action(line,'deactivate')}>Stop reusing this package</button>}</form></section>)}
 {message&&<p role={failed?'alert':'status'} className={failed?'error':''}>{message}</p>}</details>;
}

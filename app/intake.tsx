'use client';
import {useSubmission} from './components/use-submission';
import {SubmissionRecovery} from './components/submission-recovery';
import {DeliveryFields} from './components/delivery-fields';
import {emptyDelivery,validateDelivery,type DeliveryDraft} from '../lib/delivery';
import { useEffect, useRef, useState } from 'react';
import { validateProductURL } from '../lib/domain';
import { emptyDraft, restoreIntakeDraft, type IntakeDraft, type IntakeStep } from '../lib/intake-draft';
export type IntakeProps={email:string|null;demo?:boolean};
const steps: {id:IntakeStep;label:string}[]=[{id:'link',label:'Product link'},{id:'product',label:'Confirm item'},{id:'delivery',label:'Delivery'}];
const sampleUrl='https://www.amazon.com/dp/BUYAMDEMO';
export default function Intake({email,demo=false}:IntakeProps) {
  const [draft,setDraft]=useState<IntakeDraft>(emptyDraft),[delivery,setDelivery]=useState<DeliveryDraft>({...emptyDelivery}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[ready,setReady]=useState(false);
  const submission=useSubmission(email);
  const heading=useRef<HTMLHeadingElement>(null),lastStep=useRef<IntakeStep>('link');
  const storageKey=demo?'buyam-demo-intake':'buyam-intake';
  useEffect(()=>{try{const restored=restoreIntakeDraft(sessionStorage.getItem(storageKey));if(restored)setDraft(restored)}catch{}setReady(true)},[storageKey]);
  useEffect(()=>{if(ready){try{sessionStorage.setItem(storageKey,JSON.stringify(draft))}catch{}}},[draft,ready,storageKey]);
  useEffect(()=>{if(lastStep.current!==draft.step){heading.current?.focus();lastStep.current=draft.step}},[draft.step]);
  const index=steps.findIndex(step=>step.id===draft.step);
  let store='Supported US store';try{store=validateProductURL(draft.url).hostname.includes('amazon.com')?'Amazon.com':'eBay.com'}catch{}
  function update(values:Partial<IntakeDraft>){setDraft(old=>({...old,...values}));setError('')}
  function advanceLink(e?:React.FormEvent<HTMLFormElement>,url=draft.url) {
    e?.preventDefault();setError('');
    try {
      const parsed=validateProductURL(url);
      setDraft(old=>{const same=old.url===parsed.href&&Boolean(old.product);return {...old,url:parsed.href,product:demo?(same?old.product:'Wireless headphones'):old.product,variation:demo?(same?old.variation:'Black · New'):old.variation,step:'product'}});
    } catch(e){setError(e instanceof Error?e.message:'Enter a supported product link.')}
  }
  function confirmProduct(e:React.FormEvent<HTMLFormElement>){e.preventDefault();update({product:draft.product.trim(),variation:draft.variation.trim(),step:'delivery'})}
  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();if(busy||submission.checking||submission.savedId)return;setBusy(true);setError('');
    try {
      const destination=await submission.submit({url:draft.url,product:draft.product,quantity:draft.quantity,variation:draft.variation,delivery:validateDelivery(delivery)});
      if(!destination){setBusy(false);return;}try{sessionStorage.removeItem(storageKey)}catch{}
      window.location.assign(destination);
    } catch(e){setError(e instanceof Error?e.message:'Unable to save your request. Please try again.');setBusy(false)}
  }
  return <div className="intake-shell"><SubmissionRecovery id={submission.savedId} error={submission.recoveryError} startNew={submission.startNew}/>
    <section className="intake-intro"><h1>Found it abroad?<br/>Bring it home.</h1><p>Start with an Amazon.com or eBay.com link. We’ll help you get a confirmed cost for delivery to Nigeria.</p></section>
    <ol className="intake-progress" aria-label="Request progress">{steps.map((step,i)=><li key={step.id} aria-current={i===index?'step':undefined} className={i<index?'complete':''}><span aria-hidden="true">{i+1}</span>{step.label}</li>)}</ol>
    <div className={`intake-layout ${draft.step==='link'?'intake-link-layout':''}`}>
      <section className="card intake-main">
        {draft.step==='link'&&<form aria-busy={!ready} onSubmit={e=>advanceLink(e)}><h2 ref={heading} tabIndex={-1}>What caught your eye?</h2><label htmlFor="url">Amazon.com or eBay.com product link</label><div className="link-entry"><input disabled={!ready} id="url" name="url" type="url" inputMode="url" autoComplete="off" required maxLength={3000} placeholder="https://www.amazon.com/…" value={draft.url} onChange={e=>update({url:e.target.value})}/><button disabled={!ready}>Continue</button></div><p className="field-help">Paste the product page link. You’ll confirm the item before sharing delivery details.</p>{demo&&<button type="button" className="text-button" disabled={!ready} onClick={()=>advanceLink(undefined,sampleUrl)}>Try a sample item</button>}</form>}
        {draft.step==='product'&&<form onSubmit={confirmProduct}><h2 ref={heading} tabIndex={-1}>Is this your item?</h2><p className="source-label">{store} · <a href={draft.url} target="_blank" rel="noreferrer">Open your link</a></p>
          <p className="notice">{demo?'Demo preview: these are sample product details, not information fetched from your link. Edit them to try the flow.':'Automatic product retrieval is not connected yet. Copy the details from the listing below; our team will check them.'}</p>
          {demo&&<div className="sample-product"><span className="badge">Sample item</span><h3>{draft.product||'Your product'}</h3><div className="sample-price">$129.00 <span>sample price per item</span></div><p>Shipping, customs and service charges will be included in your confirmed quotation.</p></div>}
          <label htmlFor="product">Product name</label><input id="product" name="product" required maxLength={300} value={draft.product} onChange={e=>update({product:e.target.value})}/>
          <div className="two"><div><label htmlFor="quantity">Quantity</label><input id="quantity" name="quantity" type="number" required min={1} max={100} value={draft.quantity||''} onChange={e=>update({quantity:Number(e.target.value)})}/></div><div><label htmlFor="variation">Size, colour and condition</label><input id="variation" name="variation" maxLength={500} value={draft.variation} onChange={e=>update({variation:e.target.value})}/></div></div>
          <div className="step-actions"><button>Confirm item & continue</button><button type="button" className="text-button" onClick={()=>update({step:'link'})}>Change product link</button></div>
        </form>}
        {draft.step==='delivery'&&<><h2 ref={heading} tabIndex={-1}>Where’s it heading?</h2>{!email?<><p>Sign in to save your request and receive quotation updates. Your item details will stay in this tab.</p><a className="button" href="/login?next=/">Sign in to continue</a><p><button type="button" className="text-button" onClick={()=>update({step:'product'})}>Back to item details</button></p></>:<form onSubmit={submit}>
          <label htmlFor="email">{demo?'Sample customer email':'Verified email for quotation updates'}</label><input id="email" name="email" type="email" value={email} readOnly/>
          <p className="field-help">{demo?'Demo requests use Amara’s sample account. Email sending is off.':'Updates go to your verified account email.'}</p>
          <DeliveryFields value={delivery} onChange={value=>{setDelivery(value);setError('')}} disabled={busy}/><p className="notice">Quote required. Our team will review the item and delivery costs before you accept a final naira total. No payment is collected now.</p>
          <div className="step-actions"><button disabled={busy||submission.checking||Boolean(submission.savedId)}>{busy?'Saving your request…':'Request confirmed quotation'}</button><button type="button" disabled={busy} className="text-button" onClick={()=>update({step:'product'})}>Back to item details</button></div>
        </form>}</>}
        <p className="error" role="alert">{error}</p>
      </section>
      <aside className="intake-aside" aria-label={draft.step==='link'?'How it works':'Your request summary'}>{draft.step==='link'?<><h2>One link.<br/>A little less hassle.</h2><p>Confirm your item, tell us where it’s going, and get a quotation that covers the journey.</p><p className="field-help">US stores → Nigeria</p></>:<><h2>Your request</h2><p className="source-label">{store}</p><h3>{draft.product||'Product details to confirm'}</h3><p>{draft.variation||'No variation specified'} · Quantity {draft.quantity||1}</p><div className="row"><span>Delivered total</span><strong>Quote required</strong></div><p className="field-help">The team confirms the complete cost. A store price alone is not your delivered total.</p><p><a href={draft.url} target="_blank" rel="noreferrer">View original listing</a></p></>}</aside>
    </div>
  </div>;
}

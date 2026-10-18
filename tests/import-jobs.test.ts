import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {runImportJob,publicImportJob,importJobResult,importRequestId,type ImportJob} from '../lib/import-jobs.ts';
import {restoreLookup,readProductLookup,LookupEndedError} from '../lib/import-lookup-client.ts';
const url='https://www.amazon.com/dp/B0BUYAM001',now=Date.now(),id=randomUUID(),requestId=randomUUID();
const product={url,store:'Amazon.com' as const,title:'Synthetic fan',variation:'Black',image:null,unit_price_minor:1000,currency:'USD',availability:null,retrieved_at:new Date(now).toISOString(),source:'page' as const};
const job:ImportJob={id,request_id:requestId,customer_id:randomUUID(),url,status:'running',attempts:1,lease_token:randomUUID(),lease_until:new Date(now+90000).toISOString(),created_at:new Date(now).toISOString(),available_at:new Date(now).toISOString(),expires_at:new Date(now+3600000).toISOString(),result:null,result_code:'retrieving'};
test('job projections exclude owner/lease/internal fields and expired results',()=>{
 const value=publicImportJob({...job,status:'ready',result:product},now);assert.equal(value.result?.title,product.title);assert.doesNotMatch(JSON.stringify(value),/customer_id|lease_|attempts|result_code|request_id/);
 assert.equal(publicImportJob({...job,status:'ready',result:product},now+3600000).result,null);
 assert.equal(importRequestId(requestId),requestId);for(const invalid of ['x',"' or true",null])assert.throws(()=>importRequestId(invalid));
 assert.throws(()=>importJobResult({...product,url:'https://www.amazon.com/dp/B0OTHER001'},url));assert.equal(importJobResult({...product,price_receipt:'do-not-store'},url).price_receipt,undefined);
});
test('worker claims once, delegates paid budget and settles only the claimed job',async()=>{
 let claims=0,budgets=0,settles=0;
 const result=await runImportJob({claim:async()=>{claims++;return job},allowProvider:async actor=>{assert.equal(actor,job.customer_id);budgets++;return false},settle:async(claim,value)=>{assert.equal(claim.lease_token,job.lease_token);assert.deepEqual(value,product);settles++;return true}},async(target,allow)=>{assert.equal(target,url);assert.equal(await allow(),false);return product});
 assert.deepEqual(result,{processed:1,settled:1});assert.equal(claims,1);assert.equal(budgets,1);assert.equal(settles,1);
 assert.deepEqual(await runImportJob({claim:async()=>null,allowProvider:async()=>{throw Error('unexpected')},settle:async()=>{throw Error('unexpected')}},async()=>{throw Error('unexpected')}),{processed:0,settled:0});
});
test('worker errors become bounded retry requests, wrong identities are withheld and failed persistence propagates',async()=>{
 for(const retrieve of [async()=>{throw Error('private provider error')},async()=>({...product,url:'https://www.amazon.com/dp/B0OTHER001'})])await runImportJob({claim:async()=>job,allowProvider:async()=>true,settle:async(_,value)=>{assert.equal(value,null);return true}},retrieve);
 await assert.rejects(()=>runImportJob({claim:async()=>job,allowProvider:async()=>true,settle:async()=>{throw Error('database')}},async()=>product),/database/);
});
test('lookup draft restores only bounded public metadata and canonical URLs',()=>{
 const pending={requestId,url:url+'?tracking=private',createdAt:now,itemId:'line-1',jobId:id,email:'private',receipt:'private'};
 assert.deepEqual(restoreLookup(JSON.stringify(pending),now),{requestId,url,createdAt:now,itemId:'line-1',jobId:id});
 for(const patch of [{requestId:'bad'},{jobId:'bad'},{createdAt:now+1},{createdAt:now-3600000},{url:'https://localhost/private'},{itemId:'x'.repeat(101)}])assert.equal(restoreLookup(JSON.stringify({...pending,...patch}),now),null);
});
test('client resumes an existing job without enqueueing and preserves the original read timestamp',async()=>{
 const saved:any[]=[];let requests=0;
 const value=await readProductLookup({requestId,url,createdAt:now,jobId:id},new AbortController().signal,x=>saved.push(x),()=>{},(async(target)=>{requests++;assert.equal(target,'/api/v1/products/import-jobs?id='+id);return Response.json({status:'ready',result:product})}) as typeof fetch);
 assert.equal(value.retrieved_at,product.retrieved_at);assert.equal(requests,1);assert.deepEqual(saved,[]);
});
test('client creation keeps a stable key, saves the returned job and uses synchronous fallback only when explicitly disabled',async()=>{
 let calls=0;const saved:any[]=[];
 const value=await readProductLookup({requestId,url,createdAt:now},new AbortController().signal,x=>saved.push(x),()=>{},(async(target,init)=>{calls++;if(calls===1){assert.equal((init?.headers as any)['Idempotency-Key'],requestId);return Response.json({id},{status:202})}return Response.json({status:'ready',result:product})}) as typeof fetch);
 assert.equal(value.title,product.title);assert.equal(saved[0].jobId,id);assert.equal(calls,2);
 calls=0;const fallback=await readProductLookup({requestId,url,createdAt:now},new AbortController().signal,()=>{},()=>{},(async target=>{calls++;return target==='/api/v1/products/import-jobs'?Response.json({disabled:true},{status:503}):Response.json(product)}) as typeof fetch);assert.equal(fallback.title,product.title);assert.equal(calls,2);
 calls=0;await assert.rejects(()=>readProductLookup({requestId,url,createdAt:now},new AbortController().signal,()=>{},()=>{},(async()=>{calls++;return Response.json({error:'database unavailable'},{status:503})}) as typeof fetch));assert.equal(calls,1);
});
test('queued polling can be interrupted without losing recovery and terminal failures stop polling',async()=>{
 const abort=new AbortController(),messages:string[]=[];setTimeout(()=>abort.abort(),20);
 await assert.rejects(()=>readProductLookup({requestId,url,createdAt:now,jobId:id},abort.signal,()=>{throw Error('lost draft')},x=>messages.push(x),(async()=>Response.json({status:'queued'})) as typeof fetch));assert.match(messages[0],/queued/);
 await assert.rejects(()=>readProductLookup({requestId,url,createdAt:now,jobId:id},new AbortController().signal,()=>{},()=>{},(async()=>Response.json({status:'failed'})) as typeof fetch),LookupEndedError);
});

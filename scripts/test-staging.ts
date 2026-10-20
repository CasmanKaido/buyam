import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {createClient} from '@supabase/supabase-js';
import {paystackKey} from '../lib/paystack.ts';

// Explicitly scoped hosted acceptance. No rate edits, email delivery, product
// extraction, real purchases or real shipment mutations. Provider TEST checkout
// and isolated test fulfilment require explicit interactive modes.
const origin='https://buyam-staging.vercel.app';
const [project,...flags]=process.argv.slice(2);
assert.ok(flags.length===0||(flags.length===1&&['--review','--checkout-review','--delivery-review','--refund-review'].includes(flags[0])),'Choose a supported interactive review mode');
if(flags.length&&!process.stdin.isTTY)throw new Error('Browser review requires an interactive terminal.');
const operationsReview=flags[0]==='--delivery-review'?'delivery':flags[0]==='--refund-review'?'refund':null;
const checkoutReview=flags[0]==='--checkout-review'||Boolean(operationsReview);
if(checkoutReview)paystackKey();
const url=process.env.NEXT_PUBLIC_SUPABASE_URL||process.env.SUPABASE_URL;
const publicKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.SUPABASE_PUBLISHABLE_KEY;
const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert.ok(url&&publicKey&&secret&&project==='sdrdbhqndbhzzjglyevt'&&new URL(url).hostname===`${project}.supabase.co`,'Pass the approved staging database ref explicitly');
const options={auth:{persistSession:false,autoRefreshToken:false}};
const service=createClient(url,secret,options),marker=`buyam-staging-${randomUUID()}`;
// Synthetic fixture only; these accounts are deleted in finally.
const password='BuyAm-Staging-QA-2026!';
const users:string[]=[],quotes:string[]=[],orders:string[]=[];
const sessions:{auth:{signOut:()=>Promise<unknown>}}[]=[];
let stage='readiness',failed=false;
const api=(path:string,token?:string,body?:unknown,extra:Record<string,string>={})=>fetch(origin+path,{
 method:body?'POST':'GET',redirect:'manual',signal:AbortSignal.timeout(30000),
 headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`} :{}),...extra},
 ...(body?{body:JSON.stringify(body)}:{}),
});
async function json(response:Response){assert.ok(response.ok,`HTTP ${response.status}`);return response.json()}
async function browserReview(details:Record<string,unknown>){
 console.log(JSON.stringify(details));process.stdin.resume();
 try{await Promise.race([once(process.stdin,'data'),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(new Error('Review timed out')),600000);timer.unref()})])}
 finally{process.stdin.pause()}
}
async function makeUser(label:string){
 stage=`temporary ${label} account creation`;
 const email=`${marker}-${label}@example.com`;
 const user=await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{buyam_test:marker}});
 assert.equal(user.error,null);assert.ok(user.data.user);users.push(user.data.user.id);
 const client=createClient(url!,publicKey!,options);sessions.push(client);
 stage=`temporary ${label} sign-in`;
 const login=await client.auth.signInWithPassword({email,password});assert.equal(login.error,null);assert.ok(login.data.session);
 return {id:user.data.user.id,email,client,token:login.data.session.access_token};
}
try{
 assert.equal((await api('/api/v1/demo/orders')).status,404);
 assert.equal((await api('/api/v1/quotes')).status,401);
 const a=await makeUser('customer'),b=await makeUser('other'),staff=await makeUser('staff');
 stage='staff access and shipping readiness';
 assert.equal((await service.from('staff_roles').insert({user_id:staff.id,role:'staff'})).error,null);
 assert.equal((await api('/api/v1/admin/quotes?paged=true&search='+marker,a.token)).status,403);
 const settings=await json(await api('/api/v1/admin/shipping',staff.token));assert.ok(settings?.rate_usd>0,'Configure real shipping rules before cart acceptance');
 assert.equal((await api('/api/v1/admin/shipping',staff.token,{expectedVersion:settings.version,rate_usd:999,method:'actual',divisor:5000,increment_kg:0.5})).status,403);
 console.log('PASS Real customer/staff authentication, customer admin denial and owner-only rate editing.');
 stage='cart persistence and retry';
 const requestId=randomUUID(),items=[
  {id:randomUUID(),url:'https://www.amazon.com/dp/B0BUYAM001',product:marker+' known price',quantity:2,variation:'Black standard',unit_price_minor:1000,currency:'USD',seller:'Synthetic seller',condition:'New'},
  {id:randomUUID(),url:'https://www.ebay.com/itm/123456789012?var=987654321000',product:marker+' price needs review',quantity:1,variation:'Blue large',unit_price_minor:null,currency:'USD',seller:'Synthetic seller',condition:'New'},
 ];
 const body={items,delivery:{recipient_name:'Synthetic QA Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic QA Street',country:'NG'}};
 const created=await api('/api/v1/quotes',a.token,body,{'Idempotency-Key':requestId});assert.equal(created.status,201);
 const requested=await created.json();quotes.push(requested.id);
 const retry=await api('/api/v1/quotes',a.token,body,{'Idempotency-Key':requestId});assert.equal(retry.status,200);assert.equal((await retry.json()).id,requested.id);
 const quotePath=`/api/v1/quotes?id=${requested.id}`;
 const read=()=>api(quotePath,a.token).then(json);
 let quote=await read();assert.equal(quote.items.length,2);assert.equal(quote.items[1].unit_price_minor,null);assert.match(quote.items[1].url,/var=987654321000/);
 assert.equal((await api(quotePath,b.token)).status,404);
 assert.equal((await b.client.from('quotes').select('id').eq('id',requested.id)).data?.length,0);
 assert.ok((await a.client.from('quotes').select('access_hash').eq('id',requested.id)).error);
 assert.equal(quote.access_hash,undefined);assert.equal(quote.customer_id,undefined);
 const browse=await json(await api('/api/v1/admin/quotes?paged=true&search='+marker,staff.token));assert.equal(browse.total,1);
 console.log('PASS Two-store cart, unknown price, eBay variant, retry reuse, scoped staff search and customer isolation.');
 stage='clarification and measured approval';
 await json(await api('/api/v1/quotes/actions',staff.token,{id:quote.id,action:'clarify',expectedVersion:quote.state_version,text:'Please confirm the blue large option.'}));
 quote=await read();assert.equal(quote.status,'needs_information');
 await json(await api('/api/v1/quotes/actions',a.token,{id:quote.id,action:'reply',expectedVersion:quote.state_version,text:'Blue large is confirmed.'}));
 quote=await read();
 const shipping={confirmed:true,settings_version:settings.version,lines:[{weight_kg:1.1},{weight_kg:2}]};
 const breakdown={product:40,usDelivery:0,international:999,customs:0,localDelivery:0,service:1};
 // Explicit synthetic quotation FX; never updates the business FX settings.
 const approval={id:quote.id,expectedVersion:quote.state_version,fx:1385,breakdown,shipping};
 await json(await api('/api/v1/admin/quotes',staff.token,approval));quote=await read();
 assert.equal(quote.status,'approved');assert.equal(quote.shipping.settings.rate_usd,settings.rate_usd);
 const shippingCost=quote.shipping.cost_usd;
 assert.notEqual(shippingCost,999,'Browser-supplied shipping cost must be replaced by measured pricing');
 assert.equal(quote.total_minor,Math.round((41+shippingCost)*1385*100));
 assert.equal((await api('/api/v1/admin/quotes',staff.token,approval)).ok,false,'Stale approval must fail');
 const mail=await service.from('email_outbox').select('status,attempts').eq('quote_id',quote.id);assert.equal(mail.error,null);
 assert.ok(mail.data?.length);assert.ok(mail.data.every(row=>row.status==='pending'&&row.attempts===0));
 console.log(`PASS Clarification/reply and server-calculated shipping: ${quote.shipping.billable_kg}kg at USD${settings.rate_usd}/kg; browser shipping spoof rejected. Email remains queued, not sent.`);
 stage='acceptance and order authorization';
 assert.equal((await api('/api/v1/accept',b.token,{id:quote.id,revision:quote.revision})).ok,false);
 await json(await api('/api/v1/accept',a.token,{id:quote.id,revision:quote.revision}));quote=await read();
 assert.ok(quote.order_id);orders.push(quote.order_id);
 let order=await json(await api(`/api/v1/orders?id=${quote.order_id}`,a.token));
 assert.equal(order.total_minor,quote.total_minor);assert.equal(order.payment,'not_started');assert.equal(order.stage,'awaiting_payment');
 assert.equal((await api(`/api/v1/orders?id=${order.id}`,b.token)).status,404);
 assert.equal((await api(`/api/v1/orders?id=${order.id}&scope=staff`,a.token)).status,403);
 assert.equal((await api('/api/v1/orders',staff.token,{id:order.id,action:'advance',expectedVersion:order.version,nextStage:'purchased',note:'Synthetic blocked advance check'})).ok,false);
 stage='revision and reacceptance';
 const previousRevision=quote.revision;
 await json(await api('/api/v1/quotes/actions',staff.token,{id:quote.id,action:'revise',expectedVersion:quote.state_version,reason:'Synthetic confirmed listing-price correction',fx:1385,breakdown:{...breakdown,product:42},shipping}));
 assert.equal((await api('/api/v1/accept',a.token,{id:quote.id,revision:previousRevision})).ok,false);
 quote=await read();assert.equal(quote.revision,previousRevision+1);
 await json(await api('/api/v1/accept',a.token,{id:quote.id,revision:quote.revision}));quote=await read();assert.equal(quote.order_id,orders[0]);
 order=await json(await api(`/api/v1/orders?id=${quote.order_id}`,a.token));assert.equal(order.total_minor,quote.total_minor);assert.equal(order.payment,'not_started');assert.equal(order.stage,'awaiting_payment');
 const payment=await json(await api(`/api/v1/payments/paystack?order=${order.id}`,a.token));assert.equal(payment.configured,true);assert.equal(payment.payment,null);
 assert.equal((await api('/api/v1/payments/paystack',b.token,{order:order.id,version:order.version,revision:quote.revision})).ok,false);
 console.log('PASS Acceptance, stale revision rejection, same-order reacceptance, saved totals, payment availability, other-customer denial and unpaid purchase blocking.');
 if(flags.length){
  stage='browser review';await browserReview({ready:true,origin,customer:a.email,staff:staff.email,quoteId:quote.id,orderId:order.id,totalNGN:quote.total_minor/100,checkoutReview,operationsReview});
 }
 if(checkoutReview){
  stage='signed-in hosted checkout verification';
  const saved=await json(await api(`/api/v1/payments/paystack?order=${order.id}`,a.token));
  assert.equal(saved.payment?.status,'success');assert.equal(saved.payment.test,true);
  assert.equal(saved.payment.amount_minor,quote.total_minor);assert.equal(saved.payment.quote_revision,quote.revision);assert.equal(saved.payment.order_id,order.id);
  const again=await json(await api('/api/v1/payments/paystack',a.token,{action:'verify',reference:saved.payment.reference}));
  assert.deepEqual(again,saved.payment,'Repeated verification must return the same terminal receipt');
  assert.equal((await api('/api/v1/payments/paystack',b.token,{action:'verify',reference:saved.payment.reference})).ok,false);
  const receipts=await service.from('paystack_test_payments').select('reference').eq('order_id',order.id);assert.equal(receipts.error,null);assert.equal(receipts.data?.length,1);
  order=await json(await api(`/api/v1/orders?id=${order.id}`,a.token));assert.equal(order.payment,'not_started');assert.equal(order.stage,'awaiting_payment');assert.equal(order.total_minor,quote.total_minor);
  assert.equal((await api('/api/v1/orders',staff.token,{id:order.id,action:'advance',expectedVersion:order.version,nextStage:'purchased',note:'Synthetic blocked test-payment purchase check'})).ok,false);
  console.log('PASS Signed-in hosted cart checkout: saved NGN amount/revision, one TEST receipt, repeat verification, ownership and unchanged real fulfilment. Provider event replay is a separate check.');
 }
 if(operationsReview){
  stage='receipt-gated hosted test journey';
  const start=()=>api('/api/v1/test-orders',a.token,{action:'start',order:order.id}).then(json);
  const opened=await start();assert.notEqual(opened.id,order.id);assert.equal((await start()).id,opened.id);
  const path=`/api/v1/test-orders?id=${opened.id}`;
  let run=await json(await api(path+'&scope=staff',staff.token));assert.equal(run.stage,'awaiting_purchase');
  assert.equal(run.test_run.source_order_id,order.id);assert.equal(run.total_minor,quote.total_minor);
  assert.equal((await api(path,b.token)).status,404);assert.equal((await api(path+'&scope=staff',a.token)).status,403);
  assert.equal((await api('/api/v1/test-orders',a.token,{id:run.id,action:'advance',expectedVersion:run.version})).status,403);
  assert.ok((await a.client.from('test_order_runs').select('*')).error);assert.ok((await a.client.from('test_order_activity').select('*')).error);
  const customerRun=async()=>{
   const view=await json(await api(path,a.token));assert.ok(!('operations' in view));assert.equal(view.total_minor,quote.total_minor);return view;
  };
  const update=async(action:string,fields:Record<string,unknown>={})=>{
   run=await json(await api('/api/v1/test-orders',staff.token,{id:run.id,action,expectedVersion:run.version,note:'Hosted TEST update; no real purchase or shipment.',...fields}));
   const view=await customerRun();assert.equal(view.stage,run.stage);assert.equal(view.version,run.version);
  };
  const blockedAdvance=async()=>assert.equal((await api('/api/v1/test-orders',staff.token,{id:run.id,action:'advance',expectedVersion:run.version,nextStage:'purchased',note:'Blocked test transition check'})).ok,false);
  if(operationsReview==='delivery'){
   stage='hosted review and delay holds';
   for(const reviewKind of ['unavailable','cost_change']){
    await update('flag_review',{reviewKind,reviewDetails:'Private synthetic supplier note; never customer visible.'});
    assert.equal((await customerRun()).fulfillment_hold,true);await blockedAdvance();
    await update('resolve_review',{reviewDetails:'Synthetic original item and accepted price confirmed.'});
   }
   await update('delay',{note:'Test warehouse delay; no actual delivery is affected.'});assert.ok((await customerRun()).issue);await blockedAdvance();
   await update('resolve',{note:'Test delay resolved; accepted quotation unchanged.'});assert.equal((await customerRun()).issue,null);
   stage='hosted purchase and delivery milestones';
   const purchase={id:run.id,action:'advance',expectedVersion:run.version,nextStage:'purchased',storeReference:'HOSTED-TEST-STORE',purchaseCost:'42.50',note:'Synthetic purchase record only; no store order placed.'};
   const concurrent=await Promise.all([api('/api/v1/test-orders',staff.token,purchase),api('/api/v1/test-orders',staff.token,purchase)]);
   assert.equal(concurrent.filter(r=>r.status===200).length,1);assert.ok(concurrent.every(r=>[200,400,409].includes(r.status)));
   run=await json(await api(path+'&scope=staff',staff.token));assert.equal((await customerRun()).stage,'purchased');
   assert.equal(run.operations.purchase.cost_usd_cents,4250);
   await update('advance',{nextStage:'us_warehouse',warehouseReference:'HOSTED-TEST-RECEIPT',weightKg:'2.450'});assert.equal(run.operations.warehouse.weight_grams,2450);
   await update('advance',{nextStage:'shipped',shippingCost:'7.25',carrier:'Synthetic test carrier',tracking:'HOSTED-TEST-NG-123'});
   assert.equal((await customerRun()).tracking_number,'HOSTED-TEST-NG-123');
   for(const nextStage of ['arrived_nigeria','out_for_delivery','delivered'])await update('advance',{nextStage});
   assert.equal((await customerRun()).events.filter((event:{kind:string})=>event.kind==='milestone').length,7);
   assert.equal((await api('/api/v1/test-orders',a.token,{id:run.id,action:'request_cancellation',expectedVersion:run.version,reason:'Blocked post-delivery cancellation'})).ok,false);
   console.log('PASS Hosted receipt-backed delivery: review/delay holds, one concurrent purchase, warehouse grams, carrier/tracking, every customer milestone, private costs and unchanged quote amount.');
  }else{
   stage='hosted cancellation and simulated refund';
   const request=async()=>{await json(await api('/api/v1/test-orders',a.token,{id:run.id,action:'request_cancellation',expectedVersion:run.version,reason:'Synthetic customer cancellation; no actual purchase.'}));run=await json(await api(path+'&scope=staff',staff.token));};
   await request();await blockedAdvance();
   assert.equal((await api('/api/v1/test-orders',a.token,{id:run.id,action:'request_cancellation',expectedVersion:run.version,reason:'Duplicate pending test cancellation'})).ok,false);
   await update('reject_cancellation',{note:'Synthetic declined cancellation decision for acceptance testing.'});assert.equal((await customerRun()).cancellations.at(-1).status,'rejected');
   await request();await update('approve_cancellation',{note:'Synthetic cancellation approved; no real refund will be issued.'});
   assert.equal(run.stage,'cancelled');assert.equal((await customerRun()).refund.status,'pending');await blockedAdvance();
   await update('simulate_refund',{note:'Full TEST refund simulated; no provider refund or money transfer.'});
   const view=await customerRun();assert.equal(view.refund.status,'simulated');assert.equal(view.refund.amount_minor,quote.total_minor);assert.match(view.refund.reference,/^DEMO-REFUND-/);
   assert.equal((await api('/api/v1/test-orders',staff.token,{id:run.id,action:'simulate_refund',expectedVersion:run.version,note:'Blocked duplicate simulated refund'})).ok,false);
   console.log('PASS Hosted receipt-backed cancellation: pending hold, duplicate rejection, staff decline/re-request/approval, full simulated refund, duplicate-refund block and customer history. No provider refund sent.');
  }
  const audit=await service.from('test_order_activity').select('actor_id,action').eq('run_id',run.id);assert.equal(audit.error,null);
  assert.ok(audit.data?.some(row=>row.actor_id===staff.id&&row.action===(operationsReview==='delivery'?'advance':'simulate_refund')));
  const original=await json(await api(`/api/v1/orders?id=${order.id}`,a.token));assert.equal(original.payment,'not_started');assert.equal(original.stage,'awaiting_payment');assert.equal(original.total_minor,quote.total_minor);
  stage='test operations browser result review';
  await browserReview({operationsReady:true,scenario:operationsReview,origin,customer:a.email,staff:staff.email,testOrderId:run.id,sourceOrderId:order.id,stage:run.stage,totalNGN:run.total_minor/100});
 }
}catch(error){failed=true;console.error(`FAIL Hosted staging check at ${stage}; credentials and response payloads suppressed. ${error instanceof assert.AssertionError?`Assertion at ${error.stack?.match(/test-staging\.ts:\d+:\d+/)?.[0]??'unknown'}`:''}`)}
finally{
 process.stdin.pause();
 let cleanupFailed=false;
 // Revoke synthetic roles first; retain the user's real shipping settings/history.
 if(users.length&&(await service.from('staff_roles').delete().in('user_id',users)).error)cleanupFailed=true;
 for(const id of quotes){
  if((await service.from('quotes').update({order_id:null}).eq('id',id)).error)cleanupFailed=true;
  const related=await service.from('orders').select('id').eq('quote_id',id);if(related.error)cleanupFailed=true;
  for(const order of related.data??[]){
   if((await service.from('staff_activity').delete().eq('entity_id',order.id)).error)cleanupFailed=true;
   const runs=await service.from('test_order_runs').select('id').eq('source_order_id',order.id);if(runs.error)cleanupFailed=true;
   for(const run of runs.data??[]){if((await service.from('test_order_activity').delete().eq('run_id',run.id)).error)cleanupFailed=true;}
   if((await service.from('test_order_runs').delete().eq('source_order_id',order.id)).error)cleanupFailed=true;
   if((await service.from('paystack_test_payments').delete().eq('order_id',order.id)).error)cleanupFailed=true;
  }
  if((await service.from('staff_activity').delete().eq('entity_id',id)).error)cleanupFailed=true;
  for(const table of ['orders','email_outbox','audit_events','quote_submissions','quotes']){
   if((await service.from(table).delete().eq(table==='quotes'?'id':'quote_id',id)).error)cleanupFailed=true;
  }
 }
 if(users.length&&(await service.from('usage_counters').delete().in('subject',users)).error)cleanupFailed=true;
 for(const session of sessions)await session.auth.signOut();
 for(const id of users)if((await service.auth.admin.deleteUser(id)).error)cleanupFailed=true;
 if(cleanupFailed){failed=true;console.error(`FAIL Cleanup needs review: marker ${marker}; quotes ${quotes.join(',')}; users ${users.join(',')}`)}
 else console.log('PASS Synthetic users, roles, quotes, orders, queued email, activity and quota records removed. Business settings retained.');
}
if(failed)process.exitCode=1;

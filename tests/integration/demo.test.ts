import {randomUUID} from 'node:crypto';
import test from 'node:test';
const fixtureDelivery={recipient_name:'Test Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic Example Street',country:'NG'};
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import {handoffURL} from '../../extension/src/core.mjs';
import {extensionCart} from '../../lib/extension-cart.ts';

// Opt-in dev-server suite: intentionally unusable providers prove local isolation.
test('offline acceptance covers clarification, revisions, checkout, delivery, cancellation, refunds and inbox persistence', { timeout: 60000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(),'buyam-demo-http-'));
  const file = join(directory,'demo.json');
  // Snapshot only application files: no project credentials, preview cache or dev lock.
  const fixture = join(directory,'app');
  await mkdir(fixture);
  for (const path of ['app','lib','public','proxy.ts','package.json','tsconfig.json','next-env.d.ts']) {
    await cp(join(process.cwd(),path),join(fixture,path),{recursive:true});
  }
  await symlink(join(process.cwd(),'node_modules'),join(fixture,'node_modules'),'dir');
  const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=(probe.address() as {port:number}).port;
  await new Promise<void>(resolve=>probe.close(()=>resolve()));
  const origin=`http://127.0.0.1:${port}`;
  const app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{
    cwd:fixture,
    env:{...process.env,NODE_ENV:'development',BUYAM_DEMO_MODE:'true',BUYAM_DEMO_FILE:file,APP_ORIGIN:origin,SUPABASE_URL:'http://127.0.0.1:9',SUPABASE_PUBLISHABLE_KEY:'unusable-key',SUPABASE_SERVICE_ROLE_KEY:'unusable-key',RESEND_API_KEY:'unusable-key',EMAIL_FROM:'test@example.invalid'},
    stdio:['ignore','pipe','pipe'],
  });
  let log='';app.stdout.on('data',chunk=>{log+=chunk});app.stderr.on('data',chunk=>{log+=chunk});
  const api=(path:string,init:RequestInit={})=>fetch(origin+path,{...init,redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',...(path==='/api/v1/quotes'&&init.method==='POST'?{'Idempotency-Key':randomUUID()}:{}),...init.headers}});
  try {
    for(let i=0;;i++){
      try{if((await api('/login')).status===200)break}catch{}
      if(i>100||app.exitCode!==null)throw new Error('Demo test server did not start: '+log);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const account=await api('/account');assert.equal(account.status,200);const dashboard=await account.text();assert.match(dashboard,/Amara Okafor/);assert.match(dashboard,/Needs your action/);assert.match(dashboard,/In progress/);assert.doesNotMatch(dashboard,/<h2>Your quotations<\/h2>|<h2>Completed &amp; cancelled<\/h2>/);
    assert.match(await(await api('/account?view=orders')).text(),/Active orders/);
    assert.match(await(await api('/account?view=quotes&search=unmatched-search-item')).text(),/No quotes match these filters/);
    assert.match(await(await api('/account?view=account')).text(),/Verified email/);
    assert.match(await(await api('/account?view=history')).text(),/Completed &amp; cancelled/);assert.match(dashboard,/Review &amp; accept quotation/);
    assert.equal((await api('/api/v1/quotes?id=not-a-uuid')).status,400);
    assert.equal((await api('/api/v1/products/import',{method:'POST',body:JSON.stringify({url:'https://127.0.0.1/private'})})).status,400);
    assert.equal((await api('/api/v1/products/import',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({url:'https://www.amazon.com/dp/B09XS7JWHH'})})).status,403);
    assert.equal((await api('/api/v1/quotes?id=00000000-0000-4000-8000-000000000000')).status,404);
    assert.equal((await api('/orders/00000000-0000-4000-8000-000000000000')).status,404);
    const list=await (await api('/api/v1/quotes')).json();assert.equal(list.length,3);
    assert.ok(list.every((q:Record<string,unknown>)=>!('access_hash' in q)&&!('email' in q)));
    const initialReview=await(await api('/api/v1/admin/review-settings')).json();assert.equal(initialReview.minutes,3);assert.equal(initialReview.version,0);
    assert.equal((await api('/api/v1/admin/review-settings',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({expectedVersion:0,minutes:5})})).status,403);
    assert.equal((await api('/api/v1/admin/review-settings',{method:'POST',body:JSON.stringify({expectedVersion:0,minutes:0})})).status,400);
    assert.equal((await api('/api/v1/admin/review-settings',{method:'POST',body:JSON.stringify({expectedVersion:0,minutes:3})})).status,200);
    assert.equal((await api('/api/v1/admin/review-settings',{method:'POST',body:JSON.stringify({expectedVersion:0,minutes:5})})).status,400);
    const submissionKey=randomUUID();
    const created=await api('/api/v1/quotes',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify({url:'https://www.ebay.com/itm/demo',product:'Demo integration request',quantity:2,variation:'Blue',delivery:fixtureDelivery,address:'Demo address Lagos',email:'spoof@example.invalid'})});
    assert.equal(created.status,201);const q=await created.json();
    const retryBody={url:'https://www.ebay.com/itm/demo',product:'Demo integration request',quantity:2,variation:'Blue',delivery:fixtureDelivery};
    const retries=await Promise.all([api('/api/v1/quotes',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(retryBody)}),api('/api/v1/quotes',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(retryBody)})]);
    for(const retry of retries){assert.equal(retry.status,200);const saved=await retry.json();assert.equal(saved.id,q.id);assert.equal(saved.token,undefined);}
    assert.equal((await(await api(`/api/v1/quotes/submissions?request=${submissionKey}`)).json()).id,q.id);
    assert.equal((await api('/api/v1/quotes',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify({...retryBody,quantity:3})})).status,409);
    const rowsAfterRetry=await(await api('/api/v1/quotes')).json();assert.equal(rowsAfterRetry.filter((row:any)=>row.id===q.id).length,1);
    const initialQuote=await (await api(`/api/v1/quotes?id=${q.id}`)).json();assert.equal(initialQuote.status,'requested');assert.equal(initialQuote.review_wait_seconds,180);assert.equal(initialQuote.review_started_at,initialQuote.created_at);
    assert.equal((await api('/api/v1/admin/review-settings',{method:'POST',body:JSON.stringify({expectedVersion:1,minutes:5})})).status,200);
    assert.equal((await(await api(`/api/v1/quotes?id=${q.id}`)).json()).review_wait_seconds,180,'changing policy cannot restart an existing countdown');
    const action=(body:Record<string,unknown>)=>api('/api/v1/demo/quotes',{method:'POST',body:JSON.stringify({id:q.id,...body})});
    assert.equal((await action({action:'clarify',expectedVersion:0,text:'Please confirm the shoe size.'})).status,200);
    const paused=await (await api(`/api/v1/quotes?id=${q.id}`)).json();assert.equal(paused.status,'needs_information');assert.equal(paused.total_minor,null);
    assert.equal((await action({action:'reply',expectedVersion:0,text:'UK size nine.'})).status,400);
    assert.equal((await action({action:'reply',expectedVersion:1,text:'UK size nine, please.'})).status,200);
    const resumedReview=await(await api(`/api/v1/quotes?id=${q.id}`)).json();assert.equal(resumedReview.review_wait_seconds,300);assert.ok(Date.parse(resumedReview.review_started_at)>=Date.parse(initialQuote.review_started_at));
    const payload={id:q.id,expectedVersion:2,fx:1600,breakdown:{product:10,usDelivery:0,international:0,customs:0,localDelivery:0,service:1}};
    const approve=()=>api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify(payload)});
    const approvals=await Promise.all([approve(),approve()]);assert.deepEqual(approvals.map(r=>r.status).sort(),[200,400]);
    const success=approvals.find(r=>r.status===200)!;assert.equal((await success.json()).emailSent,false);
    const updated=await (await api(`/api/v1/quotes?id=${q.id}`,{headers:{Authorization:`Bearer ${q.token}`}})).json();
    assert.equal(updated.status,'approved');assert.equal(updated.total_minor,1760000);
    const accept=()=>api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:q.id,revision:1})});
    const accepted=await Promise.all([accept(),accept()]);assert.deepEqual(accepted.map(r=>r.status).sort(),[200,400]);
    const beforeRevision=await (await api(`/api/v1/quotes?id=${q.id}`)).json();
    assert.ok(beforeRevision.order_id);
    const orderUrl=`/api/v1/demo/orders?id=${beforeRevision.order_id}`;
    const order=await (await api(orderUrl)).json();assert.equal(order.stage,'awaiting_payment');assert.equal(order.payment,'not_started');
    const orderUpdate=(body:Record<string,unknown>)=>api('/api/v1/demo/orders',{method:'POST',body:JSON.stringify({id:order.id,...body})});
    const checkout=(body:Record<string,unknown>)=>api('/api/v1/demo/checkout',{method:'POST',body:JSON.stringify({id:order.id,...body})});
    assert.equal((await orderUpdate({action:'advance',expectedVersion:order.version,nextStage:'purchased',note:'Attempt unpaid purchase.'})).status,400);
    const revisedPayload={action:'revise',expectedVersion:beforeRevision.state_version,fx:1600,breakdown:{...payload.breakdown,product:20},reason:'The seller increased the price.'};
    assert.equal((await action(revisedPayload)).status,200);
    const revised=await (await api(`/api/v1/quotes?id=${q.id}`)).json();
    assert.equal((await (await api(orderUrl)).json()).stage,'awaiting_acceptance');
    assert.equal((await checkout({attemptId:crypto.randomUUID(),outcome:'success',expectedVersion:order.version,quoteRevision:1})).status,400);
    assert.equal(revised.revision,2);assert.equal(revised.status,'approved');assert.equal(revised.accepted_revision,null);
    assert.ok(revised.revisions[0].accepted_at);assert.equal(revised.revisions[0].total_minor,1760000);
    assert.equal((await accept()).status,400,'old acceptance must not approve a revised price');
    const competing=await Promise.all([action({...revisedPayload,expectedVersion:revised.state_version}),action({...revisedPayload,expectedVersion:revised.state_version})]);
    assert.deepEqual(competing.map(r=>r.status).sort(),[200,400]);
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:q.id,revision:2})})).status,400);
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:q.id,revision:3})})).status,200);
    const resumedOrder=await (await api(orderUrl)).json();assert.equal(resumedOrder.stage,'awaiting_payment');assert.equal(resumedOrder.quote_revision,3);
    let current=resumedOrder;
    for(const outcome of ['failure','cancelled']){
      const response=await checkout({attemptId:crypto.randomUUID(),outcome,expectedVersion:current.version,quoteRevision:3});assert.equal(response.status,200);
      current=(await response.json()).order;assert.equal(current.stage,'awaiting_payment');assert.equal(current.payment,'not_started');
    }
    const payment={attemptId:crypto.randomUUID(),outcome:'success',expectedVersion:current.version,quoteRevision:3,total_minor:1};
    const payments=await Promise.all([checkout(payment),checkout(payment)]);assert.deepEqual(payments.map(r=>r.status),[200,200]);
    const paid=await (await api(orderUrl)).json();assert.equal(paid.stage,'awaiting_purchase');assert.equal(paid.payment,'demo_verified');assert.equal(paid.total_minor,current.total_minor);assert.equal(paid.payment_attempts.length,3);
    assert.equal((await checkout({...payment,attemptId:crypto.randomUUID(),expectedVersion:paid.version})).status,400);
    assert.equal((await api('/api/v1/demo/checkout',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({id:order.id,...payment})})).status,403);
    assert.equal((await orderUpdate({action:'advance',expectedVersion:paid.version,nextStage:'purchased',note:'Sample item purchased after demo checkout.',storeReference:'TEST-STORE-100',purchaseCost:'20.00'})).status,200);
    const advance=async(body:Record<string,unknown>)=>{const state=await(await api(orderUrl)).json();const response=await orderUpdate({expectedVersion:state.version,...body});assert.equal(response.status,200);};
    await advance({action:'advance',nextStage:'us_warehouse',warehouseReference:'TEST-RECEIPT-100',weightKg:'0.450',note:'Sample package received at warehouse.'});
    await advance({action:'flag_review',reviewKind:'cost_change',reviewDetails:'INTERNAL shipping invoice changed; absorb difference.',note:'Shipping costs are under team review. Your accepted total has not changed.'});
    const held=await(await api(orderUrl)).json();assert.equal(held.fulfillment_hold,true);assert.equal('operations' in held,false);assert.doesNotMatch(JSON.stringify(held),/INTERNAL/);
    assert.equal((await orderUpdate({action:'advance',expectedVersion:held.version,nextStage:'shipped',carrier:'Demo carrier',tracking:'TEST-100',shippingCost:'25',note:'Attempt to bypass review.'})).status,400);
    await advance({action:'resolve_review',reviewDetails:'INTERNAL approved absorbing the difference.',note:'Review complete. We will cover the difference; your accepted total is unchanged.'});
    for(const stage of ['shipped','arrived_nigeria','out_for_delivery','delivered'])await advance({action:'advance',nextStage:stage,carrier:'Demo carrier',tracking:'TEST-100',shippingCost:'25',note:`Sample shipment milestone: ${stage}.`});
    const delivered=await(await api(orderUrl)).json();assert.equal(delivered.stage,'delivered');assert.equal(delivered.total_minor,current.total_minor);assert.equal(delivered.fulfillment_hold,false);
    const staffRecords=await(await api('/api/v1/demo/orders?scope=staff&id='+order.id)).json();assert.equal(staffRecords.operations.purchase.cost_usd_cents,2000);assert.equal(staffRecords.operations.warehouse.weight_grams,450);assert.equal(staffRecords.operations.shipping.cost_usd_cents,2500);
    assert.doesNotMatch(await(await api('/orders/'+order.id)).text(),/INTERNAL|TEST-STORE-100|TEST-RECEIPT-100/);
    const orders=await (await api('/api/v1/demo/orders?scope=staff')).json();
    const sample=orders.find((row:{sample_paid:boolean;stage:string})=>row.sample_paid&&row.stage==='us_warehouse');assert.ok(sample);
    const shipment=await api('/api/v1/demo/orders',{method:'POST',body:JSON.stringify({id:sample.id,action:'advance',expectedVersion:sample.version,nextStage:'shipped',carrier:'Demo carrier',tracking:'DEMO-NG-1001',shippingCost:'22.50',note:'Dispatched from the US warehouse.'})});assert.equal(shipment.status,200);
    const shipped=await (await api(`/api/v1/demo/orders?id=${sample.id}`)).json();assert.equal(shipped.stage,'shipped');assert.equal(shipped.tracking_number,'DEMO-NG-1001');
    assert.equal((await api('/orders/'+sample.id)).status,200);
    assert.equal((await action({action:'revise',expectedVersion:0,fx:1600,breakdown:payload.breakdown,reason:'Must not change a started order.',id:sample.quote_id})).status,400);
    const cancel=(body:Record<string,unknown>)=>api('/api/v1/demo/cancellations',{method:'POST',body:JSON.stringify({id:sample.id,...body})});
    assert.equal((await cancel({id:order.id,expectedVersion:delivered.version,reason:'Delivered order must reject cancellation.'})).status,400);
    assert.equal((await cancel({expectedVersion:shipped.version,reason:'Please cancel this sample shipment.'})).status,200);
    let cancelling=await(await api(`/api/v1/demo/orders?id=${sample.id}`)).json();
    const decide=(body:Record<string,unknown>)=>api('/api/v1/demo/orders',{method:'POST',body:JSON.stringify({id:sample.id,...body})});
    assert.equal((await decide({action:'advance',expectedVersion:cancelling.version,nextStage:'arrived_nigeria',note:'Must remain paused.'})).status,400);
    assert.equal((await decide({action:'reject_cancellation',expectedVersion:cancelling.version,note:'Sample request declined for the retry test.'})).status,200);
    cancelling=await(await api(`/api/v1/demo/orders?id=${sample.id}`)).json();
    assert.equal((await cancel({expectedVersion:cancelling.version,reason:'A second sample cancellation request.'})).status,200);
    cancelling=await(await api(`/api/v1/demo/orders?id=${sample.id}`)).json();
    assert.equal((await decide({action:'approve_cancellation',expectedVersion:cancelling.version,note:'The sample cancellation is approved.'})).status,200);
    const cancelled=await(await api(`/api/v1/demo/orders?id=${sample.id}`)).json();assert.equal(cancelled.stage,'cancelled');assert.equal(cancelled.refund.status,'pending');
    const refunds=await Promise.all([decide({action:'simulate_refund',expectedVersion:cancelled.version,note:'Full demo refund completed.'}),decide({action:'simulate_refund',expectedVersion:cancelled.version,note:'Full demo refund repeated.'})]);assert.deepEqual(refunds.map(row=>row.status).sort(),[200,400]);
    const refunded=await(await api(`/api/v1/demo/orders?id=${sample.id}`)).json();assert.equal(refunded.refund.status,'simulated');assert.equal(refunded.refund.amount_minor,refunded.total_minor);assert.equal(refunded.cancellations.length,2);
    assert.equal((await decide({action:'advance',expectedVersion:refunded.version,nextStage:'arrived_nigeria',note:'No dispatch after cancellation.'})).status,400);
    assert.equal((await api('/api/v1/demo/cancellations',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({})})).status,403);
    const finalDashboard=await(await api('/account?view=history')).text();assert.match(finalDashboard,/Full demo refund recorded/);assert.doesNotMatch(finalDashboard,/INTERNAL|TEST-STORE-100|TEST-RECEIPT-100/);
    const feed=await(await api('/api/v1/demo/inbox')).json();assert.ok(feed.some((item:{title:string})=>item.title==='Demo refund recorded'));assert.doesNotMatch(JSON.stringify(feed),/INTERNAL|TEST-STORE-100|TEST-RECEIPT-100|access_hash|amara@example/);
    const readIds=feed.slice(0,2).map((item:{id:string})=>item.id);
    assert.equal((await api('/api/v1/demo/inbox',{method:'POST',body:JSON.stringify({ids:readIds,read:true})})).status,200);
    const readFeed=await(await api('/api/v1/demo/inbox')).json();assert.ok(readIds.every((id:string)=>readFeed.find((item:{id:string})=>item.id===id).read));
    assert.equal((await api('/api/v1/demo/inbox',{method:'POST',body:JSON.stringify({ids:[readIds[0]],read:false})})).status,200);
    assert.equal((await api('/api/v1/demo/inbox',{method:'POST',body:JSON.stringify({ids:['foreign-update'],read:true})})).status,400);
    assert.equal((await api('/api/v1/demo/inbox',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({ids:readIds,read:true})})).status,403);
    assert.match(await(await api('/account/updates')).text(),/Your updates/);
    const declineCreated=await api('/api/v1/quotes',{method:'POST',body:JSON.stringify({url:'https://www.ebay.com/itm/demo-unavailable',product:'Unavailable demo item',quantity:1,variation:'Blue',delivery:fixtureDelivery,address:'Sample address Lagos'})});assert.equal(declineCreated.status,201);
    const declineRequest=await declineCreated.json(),reason='This seller no longer stocks the item. Please request another listing.';
    const declineAction=(body:Record<string,unknown>)=>api('/api/v1/demo/quotes',{method:'POST',body:JSON.stringify({id:declineRequest.id,...body})});
    assert.equal((await declineAction({action:'clarify',expectedVersion:0,text:'Please confirm another seller listing.'})).status,200);
    assert.equal((await declineAction({action:'reject',expectedVersion:1,reason:'bad'})).status,400);
    assert.equal((await declineAction({action:'reject',expectedVersion:0,reason})).status,400);
    const orderCountBefore=(await(await api('/api/v1/demo/orders?scope=staff')).json()).length;
    const declines=await Promise.all([declineAction({action:'reject',expectedVersion:1,reason}),declineAction({action:'reject',expectedVersion:1,reason})]);assert.deepEqual(declines.map(row=>row.status).sort(),[200,400]);
    const closed=await(await api('/api/v1/quotes?id='+declineRequest.id)).json();assert.equal(closed.status,'rejected');assert.equal(closed.rejection.reason,reason);assert.equal(closed.conversation.length,1);assert.equal(closed.order_id,null);
    for(const action of ['reply','clarify','revise','reject'])assert.equal((await declineAction({action,expectedVersion:closed.state_version,text:'Trying to reopen this request.',reason,fx:1600,breakdown:payload.breakdown})).status,400);
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify({...payload,id:declineRequest.id,expectedVersion:closed.state_version})})).status,400);
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:declineRequest.id,revision:0})})).status,400);
    assert.equal((await action({action:'reject',expectedVersion:revised.state_version,reason})).status,400,'started order cannot be declined as a request');
    assert.equal((await(await api('/api/v1/demo/orders?scope=staff')).json()).length,orderCountBefore);
    const closedDashboard=await(await api('/account?view=quotes')).text();assert.match(closedDashboard,/View decision/);assert.match(closedDashboard,/Request another item/);assert.match(closedDashboard,/This seller no longer stocks/);
    const declineFeed=(await(await api('/api/v1/demo/inbox')).json()).filter((item:{title:string})=>item.title==='Request declined');assert.equal(declineFeed.length,1);assert.equal(declineFeed[0].message,reason);assert.equal(declineFeed[0].href,'/quote/'+declineRequest.id);
    assert.equal((await api('/api/v1/demo/inbox',{method:'POST',body:JSON.stringify({ids:[declineFeed[0].id],read:true})})).status,200);
    assert.equal((await(await api('/api/v1/demo/inbox')).json()).find((item:{id:string})=>item.id===declineFeed[0].id).read,true);
    assert.equal((await api('/api/v1/demo/quotes',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({id:declineRequest.id,action:'reject',expectedVersion:closed.state_version,reason})})).status,403);
    const stored=JSON.parse(await readFile(file,'utf8'));
    assert.equal(stored.staff_activity.filter((row:{action:string})=>row.action==='Declined request').length,1);
    const overview=await api('/admin/overview');assert.equal(overview.status,200);const ownerPage=await overview.text();
    assert.match(ownerPage,/Outstanding work/);assert.match(ownerPage,/Shipping rate/);assert.match(ownerPage,/Recent orders/);assert.doesNotMatch(ownerPage,/<h2>Quoted versus recorded costs<\/h2>|<h2>Staff activity<\/h2>/);
    const costPage=await(await api('/admin/overview?view=costs')).text();assert.match(costPage,/Quoted versus recorded costs/);assert.doesNotMatch(costPage,/<h2>Staff activity<\/h2>/);
    const activityPage=await(await api('/admin/overview?view=activity')).text();assert.match(activityPage,/Staff activity/);assert.match(activityPage,/Recorded simulated refund/);assert.match(activityPage,/Sample operations staff/);assert.doesNotMatch(ownerPage,/access_hash|continuation_hash|INTERNAL/);
    assert.match(await(await api('/admin/overview?costs=over')).text(),/\$25\.00/);
    assert.match(await(await api('/admin/orders?search='+order.id)).text(),new RegExp(order.id));
    assert.equal(stored.staff_activity.filter((row:{action:string})=>row.action==='Recorded simulated refund').length,1,'duplicate refund must not add activity');
    assert.equal(stored.staff_activity.filter((row:{action:string})=>row.action==='Approved quotation').length,1,'concurrent approval records one action');
    assert.equal(stored.staff_activity.filter((row:{action:string})=>row.action==='Revised quotation').length,2);
    assert.ok(stored.staff_activity.every((row:{actor_id:string})=>row.actor_id==='d0000000-0000-4000-8000-000000000002'));
    assert.equal(stored.quotes.find((row:{id:string})=>row.id===q.id).status,'accepted');
    assert.equal(stored.approvals.filter((row:{quoteId:string})=>row.quoteId===q.id).length,3);
    assert.equal(stored.quotes.find((row:{id:string})=>row.id===q.id).email,'amara@example.test');
    assert.equal((await api('/account/password')).status,307);
    assert.equal((await api('/auth/confirm?token_hash=unused&type=signup')).status,307);
    assert.equal((await api('/api/v1/quotes',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify({})})).status,403);
    // Exercise the extension's real serialization and website intake before the
    // same cart passes through quotation, revised kg pricing and delivery.
    const extensionItems=[{id:'a',url:'https://www.amazon.com/dp/B09XS7JWHH',product:'Cart headphones',quantity:2,variation:'Color: Black · Condition: Used: Very Good · Seller: QA Seller · Listed availability: In stock',unit_price_minor:19800,currency:'USD',image:'https://m.media-amazon.com/images/I/test.jpg',measurements:{weight_kg:0.25,length_cm:28,width_cm:25,height_cm:10,basis:'product'}},{id:'b',url:'https://www.ebay.com/itm/123456789012?var=345678901234',product:'Cart case',quantity:1,variation:'Size: Large · Condition: New · Seller: QA Cases · Listed availability: In stock',unit_price_minor:null,currency:null}];
    const transfer=new URL(handoffURL(origin,extensionItems));assert.equal(transfer.pathname,'/extension');assert.equal(transfer.search,'');
    const cartItems=extensionCart(decodeURIComponent(transfer.hash.slice(1)));
    assert.equal((await api(transfer.pathname)).status,200);
    assert.equal(cartItems[1].unit_price_minor,null);assert.equal(cartItems[1].url,extensionItems[1].url);
    const cartResponse=await api('/api/v1/quotes',{method:'POST',body:JSON.stringify({items:cartItems,delivery:fixtureDelivery,address:'Sample delivery Lagos',product:'Forged summary',quantity:99,total_minor:1})});assert.equal(cartResponse.status,201);const cartRequest=await cartResponse.json();
    const cartQuote=await(await api('/api/v1/quotes?id='+cartRequest.id)).json();assert.equal(cartQuote.product,'Shopping cart · 2 items');assert.equal(cartQuote.quantity,3);assert.equal(cartQuote.items.length,2);assert.equal(cartQuote.total_minor,null);
    assert.deepEqual(cartQuote.items.map((item:any)=>item.variation),extensionItems.map(item=>item.variation));
    assert.equal(cartQuote.items[0].image,cartItems[0].image);assert.equal(cartQuote.items[0].measurements.basis,'product');
    const shippingSettings={expectedVersion:0,rate_usd:10,method:'higher',divisor:5000,increment_kg:0.5};
    const cartApprove={id:cartQuote.id,expectedVersion:cartQuote.state_version,fx:1600,breakdown:{...payload.breakdown,international:999}};
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify(cartApprove)})).status,400,'cart approval needs configured shipping');
    assert.equal((await api('/api/v1/admin/shipping',{method:'POST',headers:{Origin:'https://evil.example'},body:JSON.stringify(shippingSettings)})).status,403);
    assert.equal((await api('/api/v1/admin/shipping',{method:'POST',body:JSON.stringify(shippingSettings)})).status,200);
    assert.equal((await api('/api/v1/admin/shipping',{method:'POST',body:JSON.stringify(shippingSettings)})).status,400,'stale settings write rejected');
    const shipping={confirmed:true,settings_version:1,lines:[{weight_kg:0.8,length_cm:30,width_cm:20,height_cm:10},{weight_kg:0.15,length_cm:10,width_cm:10,height_cm:10}]};
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify({...cartApprove,shipping:{...shipping,confirmed:false}})})).status,400);
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify({...cartApprove,shipping})})).status,200);
    assert.equal((await api('/api/v1/admin/shipping',{method:'POST',body:JSON.stringify({...shippingSettings,expectedVersion:1,rate_usd:20})})).status,200);
    const savedCart=await(await api('/api/v1/quotes?id='+cartRequest.id)).json();assert.equal(savedCart.shipping.cost_usd,35);assert.equal(savedCart.shipping.settings.rate_usd,10);assert.equal(savedCart.breakdown.international,35,'server ignores forged international charge');
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:cartQuote.id,revision:1})})).status,200);
    const acceptedCart=await(await api('/api/v1/quotes?id='+cartRequest.id)).json(),cartOrder=await(await api('/api/v1/demo/orders?id='+acceptedCart.order_id)).json();assert.equal(cartOrder.delivery.phone,'+2348012345678');assert.equal(cartOrder.delivery.recipient_name,'Test Recipient');assert.equal(cartOrder.items.length,2);assert.equal(cartOrder.items[0].quantity,2);assert.equal(cartOrder.total_minor,7360000,'server-owned shipping and quotation control the order amount');assert.equal(cartOrder.shipping.cost_usd,35);
    assert.deepEqual(cartOrder.items.map((item:any)=>item.variation),extensionItems.map(item=>item.variation));
    assert.match(await(await api('/orders/'+cartOrder.id)).text(),/Cart headphones/);
    assert.match(await(await api('/orders/'+cartOrder.id)).text(),/Shipping by weight/);
    const currentCart=await(await api('/api/v1/quotes?id='+cartRequest.id)).json();
    const reviseCart={id:cartQuote.id,action:'revise',expectedVersion:currentCart.state_version,fx:1600,breakdown:payload.breakdown,reason:'Confirmed package rate update',shipping:{...shipping,settings_version:2}};
    assert.equal((await api('/api/v1/demo/quotes',{method:'POST',body:JSON.stringify({...reviseCart,shipping})})).status,400,'stale shipping rules rejected');
    assert.equal((await api('/api/v1/demo/quotes',{method:'POST',body:JSON.stringify(reviseCart)})).status,200);
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:cartQuote.id,revision:2})})).status,200);
    const revisedOrder=await(await api('/api/v1/demo/orders?id='+cartOrder.id)).json();assert.equal(revisedOrder.shipping.cost_usd,70);assert.equal(revisedOrder.total_minor,12960000);
    const history=await(await api('/api/v1/quotes?id='+cartRequest.id)).json();assert.equal(history.revisions[0].shipping.cost_usd,35);assert.equal(history.revisions[1].shipping.cost_usd,70);

    // The same multi-item, kg-priced order must survive checkout and every delivery stage.
    const paidCartResponse=await api('/api/v1/demo/checkout',{method:'POST',body:JSON.stringify({id:cartOrder.id,attemptId:crypto.randomUUID(),outcome:'success',expectedVersion:revisedOrder.version,quoteRevision:2,total_minor:1})});
    assert.equal(paidCartResponse.status,200);
    let cartState=(await paidCartResponse.json()).order;
    assert.equal(cartState.total_minor,12960000);assert.equal(cartState.stage,'awaiting_purchase');
    const cartStages=[
      {nextStage:'purchased',storeReference:'CART-STORE-100',purchaseCost:'400.00'},
      {nextStage:'us_warehouse',warehouseReference:'CART-WAREHOUSE-100',weightKg:'1.75'},
      {nextStage:'shipped',carrier:'Demo carrier',tracking:'CART-TRACK-100',shippingCost:'72.00'},
      {nextStage:'arrived_nigeria'},{nextStage:'out_for_delivery'},{nextStage:'delivered'},
    ];
    for(const stage of cartStages){
      const response=await api('/api/v1/demo/orders',{method:'POST',body:JSON.stringify({id:cartOrder.id,action:'advance',expectedVersion:cartState.version,note:'Sample cart delivery milestone.',...stage})});
      assert.equal(response.status,200);
      cartState=await(await api('/api/v1/demo/orders?id='+cartOrder.id)).json();
      assert.equal(cartState.stage,stage.nextStage);assert.equal(cartState.total_minor,12960000);
      assert.equal(cartState.items.length,2);assert.equal(cartState.items[0].quantity,2);
      assert.equal(cartState.items[0].image,cartItems[0].image);assert.equal(cartState.shipping.cost_usd,70);
      assert.deepEqual(cartState.items.map((item:any)=>item.variation),extensionItems.map(item=>item.variation));
      assert.equal(cartState.items[1].url,extensionItems[1].url,'Selected eBay variant survives every delivery stage');
      assert.equal(cartState.items[1].unit_price_minor,null,'An unknown listing preview is not replaced by an invented price');
    }
    const persisted=JSON.parse(await readFile(file,'utf8'));
    assert.equal(persisted.orders.find((row:{id:string})=>row.id===cartOrder.id).stage,'delivered');

    // Fractional FX must keep the exact quote total through acceptance and order creation.
    const moneyRequest=await(await api('/api/v1/quotes',{method:'POST',body:JSON.stringify({url:'https://www.amazon.com/dp/B09XS7JWHH',product:'Rounding regression fixture',quantity:1,variation:'New',delivery:fixtureDelivery,address:'Sample Lagos address'})})).json();
    const moneyBreakdown={product:0.01,usDelivery:0.01,international:0,customs:0,localDelivery:0,service:0};
    const moneyApproval={id:moneyRequest.id,expectedVersion:0,fx:1600.55,breakdown:moneyBreakdown};
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify({...moneyApproval,breakdown:{...moneyBreakdown,product:0.005}})})).status,400);
    assert.equal((await(await api('/api/v1/quotes?id='+moneyRequest.id)).json()).status,'requested','invalid minor units must not approve or mutate the request');
    assert.equal((await api('/api/v1/admin/quotes',{method:'POST',body:JSON.stringify(moneyApproval)})).status,200);
    const moneyQuote=await(await api('/api/v1/quotes?id='+moneyRequest.id)).json();assert.equal(moneyQuote.total_minor,3201);assert.equal(moneyQuote.revisions[0].total_minor,3201);
    assert.equal((await api('/api/v1/accept',{method:'POST',body:JSON.stringify({id:moneyRequest.id,revision:1})})).status,200);
    const moneyAccepted=await(await api('/api/v1/quotes?id='+moneyRequest.id)).json();
    assert.equal((await(await api('/api/v1/demo/orders?id='+moneyAccepted.order_id)).json()).total_minor,3201);

    const beforeLinkChange=await(await api(`/api/v1/quotes?id=${q.id}`)).json();
    assert.equal((await api(`/api/v1/quotes?id=${q.id}`,{headers:{Authorization:`Bearer ${q.token}`}})).status,200);
    const off=await api('/api/v1/quotes/link',{method:'POST',body:JSON.stringify({id:q.id,version:beforeLinkChange.state_version})});assert.equal(off.status,200);
    assert.equal((await api(`/api/v1/quotes?id=${q.id}`,{headers:{Authorization:`Bearer ${q.token}`}})).status,404);
    const ownedAfter=await(await api(`/api/v1/quotes?id=${q.id}`)).json();assert.equal(ownedAfter.shared_link.revoked,true);assert.ok(ownedAfter.delivery);
    assert.equal((await api('/api/v1/quotes/link',{method:'POST',body:JSON.stringify({id:q.id,version:beforeLinkChange.state_version})})).status,200,'Revocation is idempotent');

  }finally{
    app.kill('SIGTERM');if(app.exitCode===null)await once(app,'exit');
    await rm(directory,{recursive:true,force:true});
  }
});

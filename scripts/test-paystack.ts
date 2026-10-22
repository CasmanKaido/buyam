import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {cp,mkdir,mkdtemp,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
import {createDemoOrder} from '../lib/order-workflow.ts';
import {paystackKey} from '../lib/paystack.ts';
// Explicit, interactive sandbox test. Creates only temporary, non-staff users.
const [projectRef,...requestedArgs]=process.argv.slice(2);
const replay=requestedArgs.at(-1)==='--replay';
const targetArgs=replay?requestedArgs.slice(0,-1):requestedArgs;
// Never send a temporary customer JWT to an arbitrary command-line URL.
const hostedOrigin=targetArgs.length?targetArgs[1]:undefined;
if(targetArgs.length&&(targetArgs.length!==2||targetArgs[0]!=='--origin'||hostedOrigin!=='https://buyam-staging.vercel.app'))throw new Error('Hosted checks accept only --origin https://buyam-staging.vercel.app, the approved staging destination.');
if(replay&&!hostedOrigin)throw new Error('Provider replay requires the approved hosted staging destination.');
if(!process.stdin.isTTY)throw new Error('Run this interactive sandbox check in a terminal.');
const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const publicKey=process.env.SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if(!url||!key||!publicKey||new URL(url).hostname.split('.')[0]!==projectRef)throw new Error('Pass the configured Supabase project ref explicitly.');
paystackKey();
const service=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const marker=`buyam-paystack-${randomUUID()}`,email=`${marker}@example.com`;
// Synthetic fixture password only. This account is deleted after the test.
const password='BuyAm-Checkout-QA-2026!';
const quoteId=randomUUID(),orderId=randomUUID();let userId:string|undefined,app:ReturnType<typeof spawn>|undefined,fixture:string|undefined;
let failed=false,stage='temporary account';
try{
 const user=await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{buyam_test:marker}});if(user.error)throw new Error(`Fixture Auth returned HTTP ${user.error.status??500}`);assert.ok(user.data.user);userId=user.data.user.id;
 stage='temporary account sign-in';
 const customer=createClient(url,publicKey,{auth:{persistSession:false,autoRefreshToken:false}}),login=await customer.auth.signInWithPassword({email,password});if(login.error)throw new Error(`Fixture Auth returned HTTP ${login.error.status??500}`);assert.ok(login.data.session);const jwt=login.data.session.access_token;
 const at=new Date().toISOString(),expires=new Date(Date.now()+86400000).toISOString(),breakdown={product:1,usDelivery:0,international:0,customs:0,localDelivery:0,service:0};
 const q={id:quoteId,customer_id:userId,email,product:'QA Paystack sandbox · no physical purchase',url:'https://www.amazon.com/dp/BUYAMTEST',quantity:1,variation:'Sandbox test only',address:'Synthetic test address, Lagos',access_hash:'0'.repeat(64),status:'accepted',revision:1,state_version:2,accepted_revision:1,accepted_at:at,approved_at:at,expires_at:expires,fx:100,total_minor:10000,breakdown,revisions:[{revision:1,breakdown,fx:100,total_minor:10000,approved_at:at,expires_at:expires,reason:'Sandbox fixture',accepted_at:at,superseded_at:null}]};
 assert.equal((await service.from('quotes').insert(q)).error,null);
 const order=createDemoOrder(q,orderId,at);
 assert.equal((await service.from('orders').insert({id:orderId,quote_id:quoteId,customer_id:userId,created_at:at,version:0,document:order})).error,null);
 assert.equal((await service.from('quotes').update({order_id:orderId}).eq('id',quoteId)).error,null);
 let origin=hostedOrigin;
 if(!origin){
  const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=(probe.address() as {port:number}).port;await new Promise<void>(resolve=>probe.close(()=>resolve()));
  origin=`http://127.0.0.1:${port}`;
  fixture=await mkdtemp(join(tmpdir(),'buyam-paystack-browser-'));
  for(const path of ['app','lib','public','proxy.ts','package.json','tsconfig.json','next-env.d.ts'])await cp(join(process.cwd(),path),join(fixture,path),{recursive:true});
  await symlink(join(process.cwd(),'node_modules'),join(fixture,'node_modules'),'dir');
  app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(port)],{cwd:fixture,env:{...process.env,NODE_ENV:'development',BUYAM_DEMO_MODE:'false',APP_ORIGIN:origin,RESEND_API_KEY:'',EMAIL_FROM:''},stdio:['ignore','pipe','pipe']});app.stdout?.resume();app.stderr?.resume();
 }
 const api=(path:string,body?:unknown)=>fetch(origin+path,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${jwt}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
 stage='sandbox checkout initialization';
 for(let i=0;;i++){try{if((await fetch(origin+'/login')).ok)break}catch{}if(i>120)throw new Error('Server not ready');await new Promise(r=>setTimeout(r,200))}
 const checkout=await api('/api/v1/payments/paystack',{order:orderId,version:0,revision:1});const initialized=await checkout.json();if(!checkout.ok)console.error(`Sandbox initialization HTTP ${checkout.status}: ${initialized.error??'Unavailable'}`);assert.equal(checkout.status,200,'Sandbox initialization failed');assert.ok(initialized.url);
 console.log(JSON.stringify({ready:true,origin,hosted:Boolean(hostedOrigin),email,orderId,reference:initialized.reference,amountNGN:100,checkoutUrl:initialized.url}));
 // Hosted: open checkoutUrl while signed out of BuyAm to isolate the webhook.
 // Local: sign in at origin with the synthetic fixture and open its order.
 // Use only Paystack's published test flow; press Enter after the return page.
 stage='interactive sandbox checkout';process.stdin.resume();
 await Promise.race([once(process.stdin,'data'),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(new Error('Browser test timed out')),600000);timer.unref()})]);process.stdin.pause();
 if(hostedOrigin){
  // Complete checkout in a signed-out browser so the return page cannot verify
  // the receipt. A saved success before this script verifies proves delivery
  // independently of the browser callback.
  stage='independent hosted webhook verification';
  let delivered=false;
  for(let attempt=0;attempt<15;attempt++){
   const saved=await service.from('paystack_test_payments').select('status').eq('reference',initialized.reference).single();
   assert.equal(saved.error,null);
   if(saved.data?.status==='success'){delivered=true;break}
   await new Promise(resolve=>setTimeout(resolve,2000));
  }
  assert.ok(delivered,'No independently saved hosted webhook success');
  console.log('PASS Hosted receipt succeeded before explicit verification; complete checkout signed out to isolate the webhook.');
 }
 stage='server verification';const verification=await api('/api/v1/payments/paystack',{action:'verify',reference:initialized.reference});assert.equal(verification.status,200);const receipt=await verification.json();assert.equal(receipt.status,'success');assert.equal(receipt.amount_minor,10000);assert.equal(receipt.test,true);
 const persisted=await service.from('orders').select('document').eq('id',orderId).single();assert.equal(persisted.data?.document.payment,'not_started');assert.equal(persisted.data?.document.stage,'awaiting_payment');
 if(replay){
  stage='provider TEST event selection';
  const provider=async(path:string,body?:unknown)=>{
   const response=await fetch(`https://api.paystack.co/${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${paystackKey()}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(10000)});
   const result=await response.json();if(!response.ok||result.status!==true)throw new Error(`Event API returned HTTP ${response.status}`);return result.data;
  };
  const before=await service.from('paystack_test_payments').select('reference,status,provider_id,verified_at').eq('reference',initialized.reference).single();assert.equal(before.error,null);assert.ok(before.data?.provider_id);
  // The exact transaction filter and event detail are documented alternatives
  // to lookup, which returned HTTP429 for this integration during acceptance.
  const events=await provider(`integration/webhooks/events?category=transactions&event_type=charge.success&category_row_id=${encodeURIComponent(before.data.provider_id)}&limit=5`);
  assert.ok(Array.isArray(events)&&events.length===1,'Expected exactly one event for this TEST transaction');
  assert.match(events[0]._id,/^[a-f0-9]{24}$/);
  const event=await provider(`integration/webhooks/events/${events[0]._id}`);
  assert.equal(event.domain,'test');assert.equal(event.event_name,'charge.success');assert.equal(event.event_payload?.data?.reference,initialized.reference);
  assert.equal(event.webhook_url,`${hostedOrigin}/api/v1/payments/paystack/webhook`);assert.match(event._id,/^[a-f0-9]{24}$/);
  let previous=event;
  for(let i=0;i<2;i++){
   stage=`provider TEST resend ${i+1} acceptance`;
   const accepted=await provider('integration/webhooks/events/resend',{ids:[event._id]});assert.equal(accepted.count,1);assert.equal(accepted.failed,0);
   stage=`provider TEST resend ${i+1} delivery`;
   let delivered=false;
   for(let attempt=0;attempt<10;attempt++){
    const current=await provider(`integration/webhooks/events/${event._id}`);
    // Explicit resend resets trial_count. Require a newly timestamped successful
    // delivery of the exact event instead of assuming the counter is monotonic.
    if(current._id===event._id&&current.domain==='test'&&current.event_payload?.data?.reference===initialized.reference&&Date.parse(current.updatedAt)>Date.parse(previous.updatedAt)&&current.status==='Delivered'&&current.status_detail==='delivered'&&Number(current.response_code)===200){previous=current;delivered=true;break}
    await new Promise(resolve=>setTimeout(resolve,3000));
   }
   assert.ok(delivered,'Provider replay delivery was not confirmed');
   stage=`provider TEST resend ${i+1} receipt invariants`;
   const after=await service.from('paystack_test_payments').select('reference,status,provider_id,verified_at').eq('order_id',orderId);
   assert.equal(after.error,null);assert.deepEqual(after.data,[before.data],'Provider replay changed or duplicated the saved receipt');
   const journeys=await service.from('test_order_runs').select('id').eq('source_order_id',orderId);assert.equal(journeys.error,null);assert.deepEqual(journeys.data,[],'Replay created a test fulfilment journey');
   console.log(`PASS Provider resend ${i+1}: newly timestamped Delivered / HTTP200; one unchanged receipt; no test fulfilment.`);
  }
  const original=await service.from('orders').select('document').eq('id',orderId).single();assert.equal(original.error,null);assert.deepEqual(original.data?.document,persisted.data?.document,'Replay changed the original order');
  console.log('PASS Two provider-requested TEST event resends delivered HTTP200; one unchanged receipt and original unpaid order.');
 }
 console.log('PASS Real Paystack sandbox checkout verified at saved NGN amount; real fulfilment remains blocked.');
}catch(error){failed=true;console.error(`FAIL Sandbox check at ${stage}; ${error instanceof Error&&/^(Event API|Fixture Auth) returned HTTP [1-5]\d{2}$/.test(error.message)?error.message+'; ':''}provider details and credentials suppressed.`)}finally{
 process.stdin.pause();
 app?.kill('SIGTERM');if(app&&app.exitCode===null)await once(app,'exit');if(fixture)await rm(fixture,{recursive:true,force:true});
 let cleanupFailed=false;
 const runs=await service.from('test_order_runs').select('id').eq('source_order_id',orderId);if(runs.error)cleanupFailed=true;
 for(const run of runs.data??[]){if((await service.from('test_order_activity').delete().eq('run_id',run.id)).error)cleanupFailed=true;}
 if((await service.from('test_order_runs').delete().eq('source_order_id',orderId)).error)cleanupFailed=true;

 for(const [table,column,id] of [['paystack_test_payments','order_id',orderId],['orders','id',orderId],['quotes','id',quoteId]]){
  if(table==='orders'){const result=await service.from('quotes').update({order_id:null}).eq('id',quoteId);if(result.error)cleanupFailed=true}
  const result=await service.from(table).delete().eq(column,id);if(result.error)cleanupFailed=true;
 }
 if(userId&&(await service.auth.admin.deleteUser(userId)).error)cleanupFailed=true;
 if(cleanupFailed){failed=true;console.error(`Cleanup needs review: ${quoteId} / ${orderId}`)}else console.log('PASS Temporary Supabase payment fixtures removed; external Paystack test history remains in the provider dashboard.');
}
if(failed)process.exitCode=1;

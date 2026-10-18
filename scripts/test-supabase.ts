import {createPriceReceipt,verifyPriceReceipt} from '../lib/price-receipt.ts';
import {runImportJob} from '../lib/import-jobs.ts';
import { AssertionError } from 'node:assert';
const fixtureDelivery={recipient_name:'Test Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic Example Street',country:'NG'};
import { cp, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Opt-in live test. Creates only marked synthetic records; never sends email.
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !publishable || !secret) throw new Error('Complete .env.local before running live tests.');
const project = new URL(url).hostname.split('.')[0];
if (!process.argv[2] || process.argv[2] !== project) throw new Error('Pass the intended Supabase project ref explicitly: npm run test:supabase -- PROJECT_REF');
if(process.env.BUYAM_OPERATIONS_REVIEW==='1'&&!process.stdin.isTTY)throw new Error('Browser review requires an interactive terminal.');
const clientOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const service = createClient(url, secret, clientOptions);
const marker = `buyam-test-${randomUUID()}`;
// Fixed password is used only for disposable, explicitly opted-in browser fixtures.
const password = process.env.BUYAM_OPERATIONS_REVIEW==='1'?'BuyAm-Operations-QA-2026!':`${randomUUID()}A!9`;
const users: string[] = [], quotes: string[] = [],pageFixtures:string[]=[];
let stage = 'startup', failed = false;
let settingsSnapshot:any=null, changedSettingsVersion:number|null=null;
let ownerId:string|null=null;
let pricingSnapshot:any=null,pricingChangedVersion:number|null=null;

const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
const port = (probe.address() as { port: number }).port;
await new Promise<void>(resolve => probe.close(() => resolve()));
const origin = `http://127.0.0.1:${port}`;
// Keep the tested production build stable while the workspace preview is edited.
const fixture=await mkdtemp(join(tmpdir(),'buyam-live-workflow-'));
await cp('.next',join(fixture,'.next'),{recursive:true,filter:source=>!['dev','cache'].includes(relative('.next',source).split('/')[0])});
await cp('package.json',join(fixture,'package.json'));
await cp('public',join(fixture,'public'),{recursive:true});
await symlink(join(process.cwd(),'node_modules'),join(fixture,'node_modules'),'dir');
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  cwd:fixture,
  env: { ...process.env, APP_ORIGIN: origin, RESEND_API_KEY: '', EMAIL_FROM: '',PRODUCT_IMPORT_JOBS_ENABLED:'true' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
// Drain output without logging potentially sensitive URLs or provider details.
app.stdout.resume(); app.stderr.resume();
const api = (path: string, accessToken?: string, init: RequestInit = {}) => fetch(`${origin}${path}`, {
  ...init, redirect: 'manual', signal: AbortSignal.timeout(20000),
  headers: { 'Content-Type': 'application/json',...(path==='/api/v1/quotes'&&init.method==='POST'?{'Idempotency-Key':randomUUID()}:{}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...init.headers },
});
async function signIn(email: string) {
  const client = createClient(url!, publishable!, clientOptions);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  assert.ok(!error && data.session, 'Test account sign-in failed');
  return { client, token: data.session.access_token };
}
async function makeUser(label: string) {
  const email = `${marker}-${label}@example.invalid`;
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { buyam_test: marker } });
  assert.ok(!error && data.user, 'Synthetic account creation failed');
  users.push(data.user.id);
  return { id: data.user.id, email, ...await signIn(email) };
}
async function requestQuote(accessToken: string) {
  const response = await api('/api/v1/quotes', accessToken, { method: 'POST', body: JSON.stringify({ url: 'https://www.amazon.com/dp/BUYAMTEST', product: marker, quantity: 1, delivery:fixtureDelivery,address: 'Synthetic test address, Lagos', variation: 'Test only', email: 'spoof@example.invalid' }) });
  assert.equal(response.status, 201, 'Request creation failed');
  const record = await response.json(); quotes.push(record.id);
  return record as { id: string; token: string };
}
async function approve(id: string, accessToken: string) {
  const response = await api('/api/v1/admin/quotes', accessToken, { method: 'POST', body: JSON.stringify({ id, expectedVersion:0, fx: 1600, breakdown: { product: 10, usDelivery: 1, international: 2, customs: 1, localDelivery: 1, service: 1 } }) });
  assert.equal(response.status, 200, 'Staff approval failed');
  assert.equal((await response.json()).emailSent, false, 'Test must not send email');
}
try {
  for (let i = 0; ; i++) {
    try { if ((await api('/login')).status === 200) break; } catch {}
    if (i > 100 || app.exitCode !== null) throw new Error('Test application failed to start');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  stage = 'test accounts and independent sessions';
  const a = await makeUser('customer-a'), b = await makeUser('customer-b'), staff = await makeUser('staff');
  const secondSession = await signIn(a.email);
  console.log('PASS Test customers can sign in through real Supabase Auth.');

  stage = 'request persistence and isolation';
  const q = await requestQuote(a.token);
  const persisted = await service.from('quotes').select('customer_id,email,access_hash').eq('id', q.id).single();
  assert.equal(persisted.data?.customer_id, a.id); assert.equal(persisted.data?.email, a.email);
  assert.notEqual(persisted.data?.access_hash, q.token);
  const list = await api('/api/v1/quotes', secondSession.token);
  assert.equal(list.status, 200); assert.ok((await list.json()).some((row: {id:string}) => row.id === q.id));
  assert.equal((await api(`/api/v1/quotes?id=${q.id}`, b.token)).status, 404);
  assert.equal((await api('/api/v1/accept', b.token, { method: 'POST', body: JSON.stringify({ id: q.id, revision:1 }) })).status, 400);
  const directOther = await b.client.from('quotes').select('id').eq('id', q.id);
  assert.equal(directOther.error, null); assert.equal(directOther.data?.length, 0);
  const deniedHash = await a.client.from('quotes').select('access_hash').eq('id', q.id);
  assert.ok(deniedHash.error, 'Token hashes must not be directly readable');
  console.log('PASS Request persists across sessions; customer isolation and protected columns hold.');

  stage = 'staff permissions and audit';
  assert.equal((await api('/api/v1/admin/quotes', a.token)).status, 403);
  const granted = await service.from('staff_roles').insert({ user_id: staff.id, role: 'staff' }); assert.equal(granted.error, null);
  assert.equal((await api('/api/v1/admin/quotes', staff.token)).status, 200);
  await approve(q.id, staff.token);
  const audit = await service.from('audit_events').select('actor_id').eq('quote_id', q.id).eq('action', 'quote.approved');
  assert.equal(audit.error, null); assert.equal(audit.data?.length, 1); assert.equal(audit.data?.[0].actor_id, staff.id);
  const approved = await api(`/api/v1/quotes?id=${q.id}`, secondSession.token);
  assert.equal((await approved.json()).status, 'approved');
  stage='link expiry and revocation';
  assert.equal((await service.from('quotes').update({access_expires_at:new Date(Date.now()-1000).toISOString()}).eq('id',q.id)).error,null);
  assert.equal((await api(`/api/v1/quotes?id=${q.id}`,q.token)).status,404);
  assert.equal((await api(`/api/v1/quotes?id=${q.id}`,a.token)).status,200);
  const mail=await service.from('email_outbox').select('body,status,event_key,attempts').eq('quote_id',q.id).single();assert.equal(mail.error,null);
  assert.equal(mail.data?.status,'pending');assert.equal(mail.data?.event_key,`quote.ready/${q.id}/1`);assert.equal(mail.data?.attempts,0);
  const continuation=mail.data?.body.match(/#([a-f0-9]{64})/)?.[1];assert.ok(continuation);
  assert.equal((await api(`/api/v1/quotes?id=${q.id}`,continuation)).status,200,'Approval link has its own shorter expiry');
  assert.equal((await api('/api/v1/quotes/link',b.token,{method:'POST',body:JSON.stringify({id:q.id,version:1})})).status,403);
  assert.equal((await api('/api/v1/quotes/link',a.token,{method:'POST',body:JSON.stringify({id:q.id,version:0})})).status,409);
  for(let n=0;n<2;n++)assert.equal((await api('/api/v1/quotes/link',a.token,{method:'POST',body:JSON.stringify({id:q.id,version:1})})).status,200);
  assert.equal((await api(`/api/v1/quotes?id=${q.id}`,continuation)).status,404);
  assert.equal((await api('/api/v1/accept',continuation,{method:'POST',body:JSON.stringify({id:q.id,revision:1})})).status,400);
  assert.equal((await service.from('audit_events').select('id').eq('quote_id',q.id).eq('action','quote.links_revoked')).data?.length,1);
  console.log('PASS Original/approval expiry, owner-only idempotent revocation, audit and revoked capability rejection.');
  assert.equal((await api('/api/v1/accept', a.token, { method: 'POST', body: JSON.stringify({ id: q.id, revision:1 }) })).status, 200);
  assert.equal((await api('/api/v1/accept', a.token, { method: 'POST', body: JSON.stringify({ id: q.id, revision:1 }) })).status, 400);
  console.log('PASS Staff approval records its actor and is visible to the customer; acceptance is one-time.');

  stage = 'persistent cart workflow, owner settings and concurrent acceptance';
  stage = 'creating temporary owner';
  const owner=await makeUser('owner');ownerId=owner.id;
  assert.equal((await service.from('staff_roles').insert({user_id:owner.id,role:'owner'})).error,null);

  settingsSnapshot=(await service.from('workflow_settings').select('*').eq('id',true).single()).data;
  assert.ok(settingsSnapshot);
  const post=async(path:string,accessToken:string,body:unknown,headers:Record<string,string>={})=>api(path,accessToken,{method:'POST',body:JSON.stringify(body),headers});
  const json=async(response:Response)=>{const data=await response.json();assert.ok(response.ok,`Workflow request failed (HTTP ${response.status}): ${data.error??'unknown'}`);return data};
  stage='owner email status and private pagination';
  assert.equal((await api('/api/v1/admin/email-status')).status,401);
  assert.equal((await api('/api/v1/admin/email-status',a.token)).status,403);
  assert.equal((await api('/api/v1/admin/email-status',staff.token)).status,403);
  const failedEmails=Array.from({length:28},(_,index)=>({quote_id:q.id,recipient:'status-fixture@example.test',subject:marker,body:'Synthetic private message. Never deliver.',event_key:`${marker}/status/${index}`,quote_revision:1,status:'failed',last_result:'legacy_review_required',created_at:new Date(Date.now()-index*1000).toISOString()}));
  assert.equal((await service.from('email_outbox').insert(failedEmails)).error,null);
  const statusPath=`/api/v1/admin/email-status?quote=${q.id}&status=failed`;
  const statusPage=await json(await api(statusPath,owner.token));
  assert.equal(statusPage.total,28);assert.equal(statusPage.rows.length,25);assert.equal(statusPage.pages,2);
  for(const row of statusPage.rows)assert.deepEqual(Object.keys(row).sort(),['id','quote_id','quote_revision','status','attempts','next_attempt_at','lease_until','last_result','created_at','sent_at'].sort());
  assert.doesNotMatch(JSON.stringify(statusPage),/status-fixture|Synthetic private|recipient|lease_token|subject|body|sender/);
  const olderEmails=await json(await api(statusPath+'&page=999',owner.token));assert.equal(olderEmails.page,2);assert.equal(olderEmails.rows.length,3);assert.ok(olderEmails.rows.every((row:any)=>!statusPage.rows.some((seen:any)=>seen.id===row.id)));
  assert.equal((await json(await api(`/api/v1/admin/email-status?quote=${q.id}&status=sent`,owner.token))).total,0);
  assert.equal((await api('/api/v1/admin/email-status?quote=not-a-uuid',owner.token)).status,400);
  assert.equal((await api('/api/v1/admin/email-status?status=unknown',owner.token)).status,400);
  assert.equal((await service.from('email_outbox').select('id').eq('quote_id',q.id).eq('status','failed').eq('attempts',0)).data?.length,28);
  assert.ok((await a.client.from('email_outbox').select('id')).error,'Direct customer table reads remain denied');
  console.log('PASS Owner-only email status filters, stable older pages, private projection and read-only unchanged jobs. No message sent.');

  const rules={expectedVersion:settingsSnapshot.shipping?.version??0,rate_usd:10,method:'higher',divisor:5000,increment_kg:0.5};
  assert.equal((await post('/api/v1/admin/shipping',staff.token,rules)).status,403,'Operations staff cannot change owner rates');
  assert.equal((await post('/api/v1/admin/review-settings',a.token,{expectedVersion:0,minutes:4})).status,403);
  stage = 'saving owner shipping rate';
  const rate=await json(await post('/api/v1/admin/shipping',owner.token,rules));changedSettingsVersion=settingsSnapshot.version+1;
  stage = 'saving owner review time';
  await json(await post('/api/v1/admin/review-settings',owner.token,{expectedVersion:settingsSnapshot.review?.version??0,minutes:4}));changedSettingsVersion=(changedSettingsVersion??0)+1;
  const items=[{id:randomUUID(),url:'https://www.amazon.com/dp/B0BUYAM001',product:marker+' cart first',quantity:2,variation:marker+' Black standard',unit_price_minor:1000,currency:'USD'},
    {id:randomUUID(),url:'https://www.ebay.com/itm/123456789012',product:marker+' cart second',quantity:1,variation:'New',unit_price_minor:2000,currency:'USD'}];
  stage = 'creating persistent cart';
  const submissionKey=randomUUID(),cartBody={items,delivery:fixtureDelivery,address:'Synthetic test address, Lagos',customer_id:b.id};
  const duplicateSubmissions=await Promise.all([api('/api/v1/quotes',a.token,{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(cartBody)}),api('/api/v1/quotes',secondSession.token,{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(cartBody)})]);
  assert.equal(duplicateSubmissions.filter(r=>r.status===201).length,1);assert.equal(duplicateSubmissions.filter(r=>r.status===200).length,1);
  const cart=await json(duplicateSubmissions.find(r=>r.status===201)!);quotes.push(cart.id);const replay=await json(duplicateSubmissions.find(r=>r.status===200)!);assert.equal(replay.id,cart.id);assert.equal(replay.token,undefined);
  assert.equal((await json(await api(`/api/v1/quotes/submissions?request=${submissionKey}`,secondSession.token))).id,cart.id);
  assert.equal((await api(`/api/v1/quotes/submissions?request=${submissionKey}`,b.token)).status,404);
  assert.equal((await api('/api/v1/quotes',a.token,{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify({...cartBody,delivery:{...fixtureDelivery,city:'Changed city'}})})).status,409);
  assert.equal((await service.from('quote_submissions').select('quote_id').eq('customer_id',a.id).eq('request_id',submissionKey)).data?.length,1);
  assert.ok((await a.client.from('quote_submissions').select('*')).error,'Submission ledger is private');
  assert.ok((await a.client.rpc('submit_quotation',{actor:a.id,submission_id:submissionKey,content_hash:'a'.repeat(64),new_quote:{}})).error,'Customers cannot invoke internal submission transactions');
  console.log('PASS Concurrent creation/retry creates one quote, changed payload conflicts and recovery stays customer-scoped.');
  const readQuote=async()=>json(await api(`/api/v1/quotes?id=${cart.id}`,secondSession.token));
  stage = 'reading saved cart';
  let cartQuote=await readQuote();assert.equal(cartQuote.delivery.phone,'+2348012345678');assert.equal(cartQuote.items.length,2);assert.equal(cartQuote.review_wait_seconds,240);assert.equal(cartQuote.state_version,0);
  for(const privateKey of ['access_hash','continuation_hash','email','address','customer_id','approved_by'])assert.ok(!(privateKey in cartQuote));
  stage = 'clarification and customer reply';
  await json(await post('/api/v1/quotes/actions',staff.token,{id:cart.id,action:'clarify',expectedVersion:0,text:'Please confirm both options.'}));
  assert.equal((await post('/api/v1/quotes/actions',b.token,{id:cart.id,action:'reply',expectedVersion:1,text:'Forged customer answer'})).status,400);
  await json(await post('/api/v1/quotes/actions',a.token,{id:cart.id,action:'reply',expectedVersion:1,text:'Both listed options confirmed.'}));
  const shipping={confirmed:true,settings_version:rate.version,lines:[{weight_kg:1.1,length_cm:10,width_cm:10,height_cm:10},{weight_kg:2,length_cm:50,width_cm:40,height_cm:30}]};
  const price={id:cart.id,expectedVersion:2,fx:1600,breakdown:{product:40,usDelivery:0,international:0,customs:0,localDelivery:0,service:0},shipping};
  stage = 'concurrent cart approvals';
  const approvals=await Promise.all([post('/api/v1/admin/quotes',staff.token,price),post('/api/v1/admin/quotes',staff.token,price)]);
  assert.equal(approvals.filter(r=>r.status===200).length,1);assert.ok(approvals.every(r=>[200,400,409].includes(r.status)));
  cartQuote=await readQuote();assert.equal(cartQuote.shipping.billable_kg,15);assert.equal(cartQuote.shipping.cost_usd,150);assert.equal(cartQuote.total_minor,30400000);
  stage='reusable package persistence and privacy';
  assert.equal((await api(`/api/v1/admin/packages?quoteId=${cart.id}`,a.token)).status,403);
  assert.equal((await api(`/api/v1/admin/packages?quoteId=${cart.id}`)).status,401);
  const packageInput={action:'save',quoteId:cart.id,quoteVersion:cartQuote.state_version,line:0,expectedVersion:null,confirmed:true,note:marker+' measured standard boxed unit',weight_kg:999};
  let profile=await json(await post('/api/v1/admin/packages',staff.token,packageInput));
  assert.equal(profile.version,1);assert.equal(profile.weight_kg,1.1,'Measurements come from the saved quote, never caller fields');
  assert.ok((await json(await api(`/api/v1/admin/packages?quoteId=${cart.id}`,staff.token)))[0].reusable);
  const packageUpdates=await Promise.all([post('/api/v1/admin/packages',staff.token,{...packageInput,expectedVersion:1}),post('/api/v1/admin/packages',staff.token,{...packageInput,expectedVersion:1})]);
  assert.equal(packageUpdates.filter(r=>r.status===200).length,1);assert.equal(packageUpdates.filter(r=>r.status===409).length,1);
  profile=await json(await post('/api/v1/admin/packages',staff.token,{...packageInput,action:'deactivate',expectedVersion:2}));assert.equal(profile.active,false);assert.equal(profile.version,3);
  assert.equal((await json(await api(`/api/v1/admin/packages?quoteId=${cart.id}`,staff.token)))[0].reusable,false);
  profile=await json(await post('/api/v1/admin/packages',staff.token,{...packageInput,expectedVersion:3}));assert.equal(profile.version,4);
  assert.equal((await service.from('product_packages').update({verified_at:new Date(Date.now()-100*86400000).toISOString(),expires_at:new Date(Date.now()-11*86400000).toISOString()}).eq('key',profile.key)).error,null);
  assert.equal((await json(await api(`/api/v1/admin/packages?quoteId=${cart.id}`,staff.token)))[0].reusable,false);
  profile=await json(await post('/api/v1/admin/packages',staff.token,{...packageInput,expectedVersion:4}));assert.equal(profile.version,5);
  assert.equal((await service.from('product_package_events').select('id').eq('package_key',profile.key)).data?.length,5);
  assert.ok((await a.client.from('product_packages').select('*')).error);assert.ok((await b.client.from('product_package_events').select('*')).error);
  console.log('PASS Reusable packages persist with saved-source measurements, conflict protection, expiry, deactivation, reverification and private audit.');
  stage='owner pricing and customer estimates';
  const initialPricing=await service.from('estimate_pricing').select('*').eq('id',true).maybeSingle();assert.equal(initialPricing.error,null);pricingSnapshot=initialPricing.data;
  const estimateRules={enabled:true,fx:1600,fx_valid_until:new Date(Date.now()+3600000).toISOString(),us_delivery_usd:2,customs_usd:3,local_delivery_usd:4,service_mode:'percentage',service_value:5,estimate_minutes:10,expectedVersion:pricingSnapshot?.version??0};
  assert.equal((await post('/api/v1/admin/pricing',staff.token,estimateRules)).status,403);
  assert.equal((await api('/api/v1/admin/pricing',b.token)).status,403);
  let pricing=await json(await post('/api/v1/admin/pricing',owner.token,estimateRules));pricingChangedVersion=pricing.version;
  const pricingInput={id:cart.id,expectedVersion:cartQuote.state_version,product:10.1};
  assert.equal((await post('/api/v1/admin/quote-pricing',undefined as any,pricingInput)).status,401);
  assert.equal((await post('/api/v1/admin/quote-pricing',b.token,pricingInput)).status,403);
  assert.equal((await post('/api/v1/admin/quote-pricing',staff.token,{...pricingInput,expectedVersion:999})).status,409);
  assert.equal((await post('/api/v1/admin/quote-pricing',staff.token,{...pricingInput,product:1.001})).status,400);
  const suggested=await json(await post('/api/v1/admin/quote-pricing',staff.token,pricingInput));
  assert.deepEqual(suggested.charges,{usDelivery:2,customs:3,localDelivery:4,service:0.51});assert.equal(suggested.fx,1600);assert.equal(suggested.version,pricing.version);
  assert.deepEqual(await readQuote(),cartQuote,'Pricing preview must not change an issued quote');
  console.log('PASS Staff pricing preview uses verified subtotal and owner fees without mutating issued quotes; anonymous, customer and stale-version calls rejected.');
  const receipt=createPriceReceipt({...items[0],source:'page'},b.id,secret!)!;
  const estimateItem={...items[0],price_receipt:receipt};
  const estimate=await json(await post('/api/v1/products/estimate',b.token,{items:[estimateItem]}));assert.equal(estimate.status,'estimated');assert.equal(estimate.total_minor,9600000);assert.equal(estimate.currency,'NGN');
  assert.ok(!JSON.stringify(estimate).includes('verified_by'));assert.ok(!JSON.stringify(estimate).includes('source_quote'));
  assert.equal((await post('/api/v1/products/estimate',undefined as any,{items:[estimateItem]})).status,401);
  for(const line of [{...estimateItem,unit_price_minor:1},{...estimateItem,variation:'Changed option'},{...estimateItem,price_receipt:createPriceReceipt({...items[0],source:'page'},b.id,secret!,Date.now()-16*60000)}]){
   assert.equal((await json(await post('/api/v1/products/estimate',b.token,{items:[line]}))).status,'review_required');
  }
  assert.equal((await json(await post('/api/v1/products/estimate',staff.token,{items:[estimateItem]}))).status,'review_required','Price receipt is customer-bound');
  const unknown={...items[0],variation:marker+' unmatched package'};
  assert.equal((await json(await post('/api/v1/products/estimate',b.token,{items:[{...unknown,price_receipt:createPriceReceipt({...unknown,source:'page'},b.id,secret!)}]}))).status,'review_required');
  pricing=await json(await post('/api/v1/admin/pricing',owner.token,{...estimateRules,enabled:false,expectedVersion:pricing.version}));pricingChangedVersion=pricing.version;
  assert.equal((await json(await post('/api/v1/products/estimate',b.token,{items:[estimateItem]}))).status,'review_required');
  assert.equal((await post('/api/v1/admin/quote-pricing',staff.token,pricingInput)).status,400,'Paused pricing is not applied');
  assert.equal((await post('/api/v1/admin/pricing',owner.token,estimateRules)).status,409);
  assert.equal((await post('/api/v1/admin/pricing',owner.token,{...estimateRules,expectedVersion:pricing.version,fx_valid_until:new Date(Date.now()-1000).toISOString()})).status,400);
  assert.ok((await b.client.from('estimate_pricing').select('*')).error);assert.ok((await b.client.from('estimate_pricing_history').select('*')).error);
  console.log('PASS Owner-only estimate rules, exact NGN arithmetic, price/option tamper rejection, customer-bound expiry, missing package review and pause.');
  stage='automatic USD/NGN reference and owner addition';
  assert.equal((await fetch(origin+'/api/v1/admin/exchange-rate')).status,401);
  assert.equal((await fetch(origin+'/api/v1/admin/exchange-rate',{headers:{Authorization:`Bearer ${b.token}`}})).status,403);
  pricing=await json(await post('/api/v1/admin/pricing',owner.token,{...estimateRules,fx_mode:'automatic',fx_markup:5,fx:1,fx_reference:{rate:1},expectedVersion:pricing.version}));pricingChangedVersion=pricing.version;
  assert.equal(pricing.fx_mode,'automatic');assert.equal(pricing.fx_markup,5);assert.equal(pricing.fx,(Math.round(pricing.fx_reference.rate*100)+500)/100);assert.notEqual(pricing.fx_reference.rate,1);
  const automatic=await json(await post('/api/v1/products/estimate',b.token,{items:[estimateItem]}));
  assert.equal(automatic.status,'estimated');assert.equal(automatic.fx,pricing.fx);assert.equal(automatic.fx_source.provider,'ExchangeRate-API');assert.equal(automatic.fx_markup,5);assert.equal(automatic.total_minor,Math.round(6000*pricing.fx));
  assert.equal((await post('/api/v1/admin/pricing',owner.token,{...estimateRules,fx_mode:'automatic',fx_markup:-1,expectedVersion:pricing.version})).status,400);
  pricing=await json(await post('/api/v1/admin/pricing',owner.token,{...estimateRules,fx_mode:'automatic',fx_markup:5,enabled:false,expectedVersion:pricing.version}));pricingChangedVersion=pricing.version;
  assert.equal((await json(await post('/api/v1/products/estimate',b.token,{items:[estimateItem]}))).status,'review_required');
  console.log('PASS Automatic live USD/NGN reference plus owner addition, server-owned feed snapshot, attributed estimate, invalid addition and pause.');
  stage='durable customer-scoped product lookups';
  const lookupRequest=randomUUID(),lookupURL='https://www.amazon.com/dp/B0BUYAM001';
  const lookups=await Promise.all([1,2].map(()=>post('/api/v1/products/import-jobs',b.token,{url:lookupURL},{'Idempotency-Key':lookupRequest})));
  // post helper may add its own headers only for quotes; lookup keys remain caller-owned.
  const lookupRows=await Promise.all(lookups.map(json));assert.equal(lookupRows[0].id,lookupRows[1].id);const lookupId=lookupRows[0].id;
  assert.equal((await api('/api/v1/products/import-jobs?id='+lookupId,a.token)).status,404);
  assert.equal((await post('/api/v1/products/import-jobs',b.token,{url:'https://www.amazon.com/dp/B0OTHER001'},{'Idempotency-Key':lookupRequest})).status,409);
  assert.ok((await b.client.from('product_import_jobs').select('*')).error);
  const staleRead=new Date(Date.now()-20*60000).toISOString();let paidAttempts=0;
  await runImportJob({
    async claim(){const {data,error}=await service.rpc('claim_product_import',{only_customer:b.id});assert.equal(error,null);return data},
    async settle(job,product){const {data,error}=await service.rpc('settle_product_import',{job_id:job.id,claim_token:job.lease_token,product});assert.equal(error,null);return data},
    async allowProvider(){paidAttempts++;return false},
  },async()=>({url:lookupURL,store:'Amazon.com',title:'Synthetic saved import',variation:'Black',image:null,unit_price_minor:1000,currency:'USD',availability:null,retrieved_at:staleRead,source:'page'}));
  const reopened=await json(await api('/api/v1/products/import-jobs?id='+lookupId,b.token));
  assert.equal(reopened.status,'ready');assert.equal(reopened.result.retrieved_at,staleRead);assert.equal(paidAttempts,0);
  assert.doesNotMatch(JSON.stringify(reopened),/lease_token|customer_id|result_code|request_id/);
  assert.equal(verifyPriceReceipt(reopened.result.price_receipt,{url:lookupURL,variation:'Black',unit_price_minor:1000,currency:'USD'},b.id,secret!),null);
  const replayedLookup=await json(await post('/api/v1/products/import-jobs',b.token,{url:lookupURL},{'Idempotency-Key':lookupRequest}));assert.equal(replayedLookup.id,lookupId);
  console.log('PASS Durable lookup idempotency, customer isolation, scoped worker, private leases and unchanged original price-read expiry. No store/provider call.');

  stage = 'concurrent cart acceptances';
  const accepted=await Promise.all([post('/api/v1/accept',a.token,{id:cart.id,revision:1}),post('/api/v1/accept',secondSession.token,{id:cart.id,revision:1})]);
  console.log(`CHECK Concurrent acceptance HTTP statuses: ${accepted.map(r=>r.status).join(', ')}`);
  assert.equal(accepted.filter(r=>r.status===200).length,1);assert.ok(accepted.every(r=>[200,400,409].includes(r.status)));
  stage='saved order identity after concurrent acceptance';
  cartQuote=await readQuote();const orderId=cartQuote.order_id;assert.ok(orderId);
  const persistedOrders=await service.from('orders').select('id').eq('quote_id',cart.id);assert.equal(persistedOrders.data?.length,1);
  stage='other customer order isolation';
  assert.equal((await api(`/api/v1/orders?id=${orderId}`,b.token)).status,404);
  assert.ok((await a.client.from('quotes').select('delivery').eq('id',cart.id)).error,'Private contact column must remain server-only');
  const sharedDelivery=await api(`/api/v1/quotes?id=${cart.id}`,cart.token);assert.equal(sharedDelivery.status,200);assert.ok(!('delivery' in await sharedDelivery.json()),'Shared capability cannot reveal contact');
  stage='direct order document denial';
  assert.ok((await b.client.from('orders').select('*')).error,'Raw order documents must not be exposed to customers');
  stage='direct internal transaction denial';
  assert.ok((await a.client.rpc('commit_workflow',{expected_settings:0,quote_changes:[],order_changes:[],settings_change:null,activities:[],read_changes:[],actor_id:a.id})).error,'Customers must not invoke internal transactions');
  stage = 'rate change and quote revision';
  const rate2=await json(await post('/api/v1/admin/shipping',owner.token,{...rules,expectedVersion:rate.version,rate_usd:12}));changedSettingsVersion=(changedSettingsVersion??0)+1;
  cartQuote=await readQuote();assert.equal(cartQuote.shipping.settings.rate_usd,10,'Rate changes do not reprice issued quotes');
  await json(await post('/api/v1/quotes/actions',staff.token,{...price,action:'revise',expectedVersion:4,shipping:{...shipping,settings_version:rate2.version},reason:'Synthetic package price update'}));
  assert.equal((await post('/api/v1/accept',a.token,{id:cart.id,revision:1})).status,400,'Old acceptance cannot carry over');
  let order=await json(await api(`/api/v1/orders?id=${orderId}`,a.token));assert.equal(order.stage,'awaiting_acceptance');
  await json(await post('/api/v1/accept',a.token,{id:cart.id,revision:2}));
  cartQuote=await readQuote();assert.equal(cartQuote.order_id,orderId);assert.equal(cartQuote.revisions.length,2);assert.equal(cartQuote.revisions[0].shipping.cost_usd,150);assert.equal(cartQuote.shipping.cost_usd,180);
  order=await json(await api(`/api/v1/orders?id=${orderId}`,secondSession.token));assert.equal(order.delivery.phone,'+2348012345678');assert.equal(order.total_minor,35200000);assert.equal(order.quote_revision,2);assert.equal(order.payment,'not_started');
  assert.equal((await post('/api/v1/demo/checkout',a.token,{id:orderId})).status,404,'Simulation remains disabled in production');
  assert.equal((await post('/api/v1/orders',staff.token,{id:orderId,action:'advance',nextStage:'purchased',expectedVersion:order.version,note:'Attempt unpaid purchase'})).status,400);
  stage = 'customer-safe order update';
  await json(await post('/api/v1/orders',staff.token,{id:orderId,action:'note',expectedVersion:order.version,note:'Synthetic customer update from staff.'}));
  order=await json(await api(`/api/v1/orders?id=${orderId}`,a.token));assert.ok(!('operations' in order),'Private staff records stay out of customer responses');
  stage = 'persistent inbox';
  const inbox=await json(await api('/api/v1/inbox',a.token));const update=inbox.find((row:any)=>row.message==='Synthetic customer update from staff.');assert.ok(update);
  await json(await post('/api/v1/inbox',a.token,{ids:[update.id],read:true}));
  const refreshedInbox=await json(await api('/api/v1/inbox',secondSession.token));assert.equal(refreshedInbox.find((row:any)=>row.id===update.id).read,true);
  assert.ok(!(await json(await api('/api/v1/inbox',b.token))).some((row:any)=>row.id===update.id));
  stage = 'persistent Paystack test fulfilment';
  const makeTestRun=async(sourceId:string)=>{
    const source=await json(await api(`/api/v1/orders?id=${sourceId}`,a.token));
    const reference=`buyam-${randomUUID()}`;
    // Explicit synthetic verified-receipt fixture: no provider charge or verification is claimed here.
    const inserted=await service.from('paystack_test_payments').insert({reference,order_id:sourceId,customer_id:a.id,quote_revision:source.quote_revision,amount_minor:source.total_minor,currency:'NGN',email:a.email,status:'success',provider_id:`fixture-${randomUUID()}`,provider_status:'success',verified_at:new Date().toISOString()});assert.equal(inserted.error,null);
    const starts=await Promise.all([post('/api/v1/test-orders',a.token,{action:'start',order:sourceId}),post('/api/v1/test-orders',secondSession.token,{action:'start',order:sourceId})]);
    const first=await json(starts[0]),second=await json(starts[1]);assert.equal(first.id,second.id,'Retry must reuse one run');assert.equal(first.delivery.phone,'+2348012345678');return first;
  };
  assert.notEqual((await post('/api/v1/test-orders',a.token,{action:'start',order:orderId})).status,200,'Unverified order cannot start test fulfilment');
  let testOrder=await makeTestRun(orderId);
  assert.equal((await api(`/api/v1/test-orders?id=${testOrder.id}`,b.token)).status,404);
  assert.equal((await api('/api/v1/test-orders?scope=staff',a.token)).status,403);
  assert.equal((await post('/api/v1/test-orders',a.token,{id:testOrder.id,action:'advance'})).status,403);
  assert.ok((await a.client.from('test_order_runs').select('*')).error);assert.ok((await a.client.from('test_order_activity').select('*')).error);
  assert.ok((await a.client.rpc('start_test_order',{target_order:orderId,actor:a.id})).error);
  const updateTest=async(action:string,fields:Record<string,unknown>={})=>{testOrder=await json(await post('/api/v1/test-orders',staff.token,{id:testOrder.id,action,expectedVersion:testOrder.version,note:'Synthetic test customer update',...fields}));};
  await updateTest('flag_review',{reviewKind:'unavailable',reviewDetails:'Test supplier reports unavailable variant'});
  assert.equal((await json(await api(`/api/v1/test-orders?id=${testOrder.id}`,a.token))).fulfillment_hold,true);
  assert.equal((await post('/api/v1/test-orders',staff.token,{id:testOrder.id,action:'advance',expectedVersion:testOrder.version,nextStage:'purchased',note:'Invalid held purchase'})).status,400);
  await updateTest('resolve_review',{reviewDetails:'Original test item available again'});await updateTest('delay');await updateTest('resolve');
  const purchase={id:testOrder.id,action:'advance',expectedVersion:testOrder.version,nextStage:'purchased',storeReference:'TEST-STORE-123',purchaseCost:'100.50',note:'Test purchase recorded; no store order placed'};
  const concurrent=await Promise.all([post('/api/v1/test-orders',staff.token,purchase),post('/api/v1/test-orders',staff.token,purchase)]);assert.equal(concurrent.filter(r=>r.status===200).length,1,'Only one concurrent milestone succeeds');
  testOrder=await json(await api(`/api/v1/test-orders?id=${testOrder.id}&scope=staff`,staff.token));
  await updateTest('advance',{nextStage:'us_warehouse',warehouseReference:'TEST-US-RECEIPT',weightKg:'2.450'});
  await updateTest('advance',{nextStage:'shipped',shippingCost:'20',carrier:'Test carrier',tracking:'TEST-NG-123'});
  for(const nextStage of ['arrived_nigeria','out_for_delivery','delivered'])await updateTest('advance',{nextStage});
  const customerTest=await json(await api(`/api/v1/test-orders?id=${testOrder.id}`,secondSession.token));assert.equal(customerTest.stage,'delivered');assert.ok(!('operations' in customerTest));assert.equal(customerTest.tracking_number,'TEST-NG-123');
  const original=await json(await api(`/api/v1/orders?id=${orderId}`,a.token));assert.equal(original.stage,'awaiting_payment');assert.equal(original.payment,'not_started');
  const firstQuote=await json(await api(`/api/v1/quotes?id=${q.id}`,a.token));testOrder=await makeTestRun(firstQuote.order_id);
  testOrder=await json(await post('/api/v1/test-orders',a.token,{id:testOrder.id,action:'request_cancellation',expectedVersion:testOrder.version,reason:'Synthetic test cancellation'}));
  assert.ok(!('operations' in testOrder));await updateTest('approve_cancellation');assert.equal(testOrder.refund.status,'pending');await updateTest('simulate_refund');assert.equal(testOrder.refund.status,'simulated');
  assert.equal((await post('/api/v1/test-orders',staff.token,{id:testOrder.id,action:'simulate_refund',expectedVersion:testOrder.version,note:'Duplicate refund attempt'})).status,400);
  const auditRuns=await service.from('test_order_activity').select('actor_id,action').eq('run_id',testOrder.id);assert.ok(auditRuns.data?.some(row=>row.actor_id===staff.id&&row.action==='simulate_refund'));
  console.log('PASS Persistent test purchase-to-delivery, reviews/delays, concurrent updates, privacy, cancellation/refund and unchanged real unpaid orders.');
  if(process.env.BUYAM_OPERATIONS_REVIEW==='1'){
    console.log(`REVIEW ${origin}/admin/test-orders · synthetic staff ${staff.email} · synthetic customer ${a.email}`);
    console.log('Review the synthetic test journeys, then press Enter to finish and clean up.');
    await new Promise<void>((resolve,reject)=>{
      const finish=(error?:Error)=>{clearTimeout(timeout);process.stdin.pause();process.stdin.removeListener('data',done);process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);error?reject(error):resolve();};
      const done=()=>finish(),stop=()=>finish(new Error('Review interrupted'));
      const timeout=setTimeout(()=>finish(new Error('Review timed out')),600000);
      process.stdin.resume();process.stdin.once('data',done);process.once('SIGTERM',stop);process.once('SIGINT',stop);
    });
  }
  stage = 'unpaid cancellation';
  const cancel=await json(await post('/api/v1/orders/cancellations',a.token,{id:orderId,expectedVersion:order.version,reason:'Synthetic cancellation verification'}));
  await json(await post('/api/v1/orders',staff.token,{id:orderId,action:'approve_cancellation',expectedVersion:cancel.version,note:'Synthetic cancellation approved.'}));
  order=await json(await api(`/api/v1/orders?id=${orderId}`,a.token));assert.equal(order.stage,'cancelled');assert.ok(!order.refund);
  const activity=await service.from('staff_activity').select('actor_id').eq('entity_id',cart.id);assert.ok((activity.data?.length??0)>=3);assert.ok(activity.data?.every(row=>row.actor_id===staff.id));
  console.log('PASS Durable cart/package pricing, owner-only settings, clarification, concurrent approval/acceptance, revisions, private orders, inbox reads and unpaid cancellation.');

  stage = 'expiry and role revocation';
  const expiring = await requestQuote(a.token); await approve(expiring.id, staff.token);
  const expired = await service.from('quotes').update({ expires_at: new Date(Date.now()-60000).toISOString() }).eq('id', expiring.id); assert.equal(expired.error, null);
  assert.equal((await api('/api/v1/accept', a.token, { method: 'POST', body: JSON.stringify({ id: expiring.id, revision:1 }) })).status, 400);
  const revoked = await service.from('staff_roles').delete().eq('user_id', staff.id); assert.equal(revoked.error, null);
  assert.equal((await api('/api/v1/admin/quotes', staff.token)).status, 403);
  console.log('PASS Expired quotation acceptance is blocked and staff revocation takes effect immediately.');

  stage = 'cookie session and recovery callback';
  const recovery = await service.auth.admin.generateLink({ type: 'recovery', email: a.email });
  assert.ok(!recovery.error && recovery.data.properties.hashed_token, 'Recovery link generation failed');
  const confirmed = await api(`/auth/confirm?type=recovery&token_hash=${encodeURIComponent(recovery.data.properties.hashed_token)}`);
  assert.equal(confirmed.status, 307); assert.equal(confirmed.headers.get('location'), `${origin}/account/password`);
  const cookies = confirmed.headers.getSetCookie(); assert.ok(cookies.some(cookie => /HttpOnly/i.test(cookie)));
  const cookieHeader = cookies.map(cookie => cookie.split(';')[0]).join('; ');
  assert.equal((await api('/account/password', undefined, { headers: { Cookie: cookieHeader } })).status, 200);
  assert.equal((await api('/account', undefined, { headers: { Cookie: cookieHeader } })).status, 200);
  console.log('PASS Real recovery token establishes a protected cookie session and opens password/account pages.');
  stage='full-history pagination and scoped search';
  const archive=Array.from({length:127},(_,n)=>({id:randomUUID(),customer_id:a.id,email:a.email,product:marker+(n===0?' oldest needle':' archive '+n),url:'https://www.amazon.com/dp/BUYAMTEST',quantity:1,variation:'New',address:'Synthetic test address',access_hash:'a'.repeat(64),created_at:new Date(Date.UTC(2000,0,1)+n*1000).toISOString(),status:'requested',delivery:{...fixtureDelivery,phone:'+2348012345678'}}));
  pageFixtures.push(...archive.map(row=>row.id));assert.equal((await service.from('quotes').insert(archive)).error,null);
  const firstPage=await json(await api('/api/v1/quotes?paged=true',a.token));assert.ok(firstPage.total>=127);assert.equal(firstPage.rows.length,25);
  const lastPage=await json(await api('/api/v1/quotes?paged=true&page='+firstPage.pages,a.token));assert.ok(lastPage.rows.some((row:any)=>row.id===archive[0].id));
  const searchParams=new URLSearchParams({paged:'true',search:marker+' oldest needle',status:'requested'});
  const staffPage=await json(await api('/api/v1/admin/quotes?'+searchParams,owner.token));assert.equal(staffPage.total,1);assert.equal(staffPage.rows[0].id,archive[0].id);assert.equal(staffPage.rows[0].access_hash,undefined);
  assert.equal((await json(await api('/api/v1/quotes?'+searchParams,b.token))).total,0);
  const allOrders=await json(await api('/api/v1/orders?paged=true&scope=staff&queue=waiting',owner.token));assert.ok(allOrders.rows.every((order:any)=>['awaiting_payment','awaiting_acceptance'].includes(order.stage)));
  const testRuns=await json(await api('/api/v1/test-orders?paged=true&scope=staff',owner.token));assert.ok(Array.isArray(testRuns.rows));
  assert.equal((await service.from('quotes').delete().in('id',pageFixtures)).error,null);pageFixtures.length=0;
  console.log('PASS 127 older requests remain reachable; server search/status precede paging, with private projections and customer isolation.');
  stage='shared usage concurrency and retry exemption';
  const slots=await Promise.all(Array.from({length:12},()=>service.rpc('consume_usage',{usage_action:'import',actor:a.id})));
  slots.forEach(slot=>assert.equal(slot.error,null));assert.equal(slots.filter(slot=>slot.data.allowed).length,10);
  const deniedLookup=await post('/api/v1/products/import',a.token,{url:'https://www.amazon.com/dp/B09XS7JWHH'});assert.equal(deniedLookup.status,429);assert.ok(Number(deniedLookup.headers.get('Retry-After'))>0);
  assert.ok((await a.client.from('usage_counters').select('*')).error);
  assert.ok((await a.client.rpc('consume_usage',{usage_action:'import',actor:a.id})).error);
  // Reserve the remaining quote slots, then check the real HTTP boundary and retry exemption.
  for(let n=0;n<10;n++)await service.rpc('consume_usage',{usage_action:'quote',actor:a.id});
  const deniedQuote=await post('/api/v1/quotes',a.token,cartBody);assert.equal(deniedQuote.status,429);assert.ok(Number(deniedQuote.headers.get('Retry-After'))>0);
  const savedRetry=await api('/api/v1/quotes',a.token,{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(cartBody)});assert.equal(savedRetry.status,200);assert.equal((await savedRetry.json()).id,cart.id);
  console.log('PASS Shared concurrent quotas, HTTP 429/retry headers, private counters and saved-quote retry exemption.');
} catch(error) {
  failed = true;
  console.error(`FAIL Live verification at: ${stage}. Provider details and credentials are suppressed.`);
  if(error instanceof Error&&error.message.startsWith('Workflow request failed'))console.error(error.message);
  console.error(`Failure category: ${error instanceof Error&&['AbortError','TimeoutError','TypeError','AssertionError','Error'].includes(error.name)?error.name:'other'}`);
  if(error instanceof DOMException)console.error(`Request transport: ${error.name}`);
  if(error instanceof AssertionError){console.error(`Assertion location: ${error.stack?.match(/test-supabase\.ts:\d+:\d+/)?.[0]??'unknown'}; numeric actual: ${typeof error.actual==='number'?error.actual:'hidden'}; numeric expected: ${typeof error.expected==='number'?error.expected:'hidden'}`);}
} finally {
  app.kill('SIGTERM'); if (app.exitCode === null) await once(app, 'exit');
  await rm(fixture,{recursive:true,force:true});
  let cleanupFailed = false;
  if(pageFixtures.length&&(await service.from('quotes').delete().in('id',pageFixtures)).error)cleanupFailed=true;
  for (const id of quotes) {
    await service.from('quotes').update({order_id:null}).eq('id',id);
    await service.from('staff_activity').delete().eq('entity_id',id);
    const related=await service.from('orders').select('id').eq('quote_id',id);
    for(const order of related.data??[]){
      await service.from('staff_activity').delete().eq('entity_id',order.id);
      const runs=await service.from('test_order_runs').select('id').eq('source_order_id',order.id);if(runs.error)cleanupFailed=true;
      for(const run of runs.data??[]){if((await service.from('test_order_activity').delete().eq('run_id',run.id)).error)cleanupFailed=true;}
      if((await service.from('test_order_runs').delete().eq('source_order_id',order.id)).error)cleanupFailed=true;
      if((await service.from('paystack_test_payments').delete().eq('order_id',order.id)).error)cleanupFailed=true;
    }
    if((await service.from('product_packages').delete().eq('source_quote',id)).error)cleanupFailed=true;
    for (const table of ['orders','email_outbox', 'audit_events', 'quotes']) {
      try {
        const { error } = await service.from(table).delete().eq(table === 'quotes' ? 'id' : 'quote_id', id);
        if (error) cleanupFailed = true;
      } catch { cleanupFailed = true; }
    }
  }
  if(settingsSnapshot&&changedSettingsVersion!==null){
    const restored=await service.from('workflow_settings').update({version:settingsSnapshot.version,shipping:settingsSnapshot.shipping,review:settingsSnapshot.review}).eq('id',true).eq('version',changedSettingsVersion).select('id');
    if(restored.error||restored.data?.length!==1)cleanupFailed=true;
    if(ownerId){const removed=await service.from('rate_history').delete().eq('actor_id',ownerId);if(removed.error)cleanupFailed=true;}
  }
  if(pricingChangedVersion!==null){
    const restored=pricingSnapshot?await service.from('estimate_pricing').update({version:pricingSnapshot.version,document:pricingSnapshot.document,updated_by:pricingSnapshot.updated_by,updated_at:pricingSnapshot.updated_at}).eq('id',true).eq('version',pricingChangedVersion).select('id'):await service.from('estimate_pricing').delete().eq('id',true).eq('version',pricingChangedVersion).select('id');
    if(restored.error||restored.data?.length!==1)cleanupFailed=true;
    if(ownerId&&(await service.from('estimate_pricing_history').delete().eq('actor',ownerId)).error)cleanupFailed=true;
  }
  if(users.length&&(await service.from('usage_counters').delete().in('subject',users)).error)cleanupFailed=true;
  for (const id of users) {
    try { const { error } = await service.auth.admin.deleteUser(id); if (error) cleanupFailed = true; }
    catch { cleanupFailed = true; }
  }
  if (cleanupFailed) {
    failed = true; console.error(`FAIL Cleanup requires review. Synthetic marker: ${marker}; quote IDs: ${quotes.join(', ')}; user IDs: ${users.join(', ')}`);
  } else console.log('PASS Temporary users, quotes, outbox and audit records removed. No email was sent.');
}
if (failed) process.exitCode = 1;

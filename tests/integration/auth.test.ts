import {localRecordPage} from '../../lib/record-page.ts';
import {createHmac,randomUUID} from 'node:crypto';
const fixtureDelivery={recipient_name:'Test Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic Example Street',country:'NG'};
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Real Next.js routes + SDK, isolated fake Supabase transport. Never uses project secrets.
test('API authentication, ownership, staff authorization and capability regression', { timeout: 60000 }, async () => {
  const ids = { customer: '11111111-1111-4111-8111-111111111111', other: '22222222-2222-4222-8222-222222222222', staff: '33333333-3333-4333-8333-333333333333', owner: '44444444-4444-4444-8444-444444444444' };
  const sessionToken = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: ids.customer, exp: Math.floor(Date.now()/1000)+3600 })).toString('base64url')}.test-signature`;
  let quoteId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  let storedQuote:any={id:quoteId,customer_id:ids.customer,product:'Test shoe',status:'requested',state_version:0,revision:0,revisions:[],conversation:[],order_id:null,access_hash:'not-a-real-hash'};
  const submissions:any[]=[];
  const storedOrders:any[]=[];
  const payments:any[]=[];let initializes=0,verifies=0;
  const refunds:any[]=[];let refundPosts=0,refundTimeout=true;
  const refundRun='55555555-5555-4555-8555-555555555555';
  const calls: { url: URL; method: string; body: Record<string, unknown> }[] = [];
  const provider = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://localhost');
    res.setHeader('Content-Type', 'application/json');
    if (url.pathname === '/auth/v1/user') {
      const credential = req.headers.authorization?.replace('Bearer ', '');
      const name = (credential === sessionToken ? 'customer' : credential) as keyof typeof ids | 'unverified';
      if (!ids[name as keyof typeof ids] && name !== 'unverified') { res.writeHead(401); res.end(JSON.stringify({ message: 'Invalid token' })); return; }
      res.end(JSON.stringify({ id: name === 'unverified' ? ids.customer : ids[name as keyof typeof ids], email: `${name}@example.com`, email_confirmed_at: name === 'unverified' ? undefined : '2026-10-15T00:00:00Z', app_metadata: {}, user_metadata: { role: 'owner' } })); return;
    }
    let body = ''; for await (const chunk of req) body += chunk;
    if (url.pathname === '/auth/v1/verify') {
      if (JSON.parse(body).token_hash !== 'valid-signup') { res.writeHead(403); res.end(JSON.stringify({ message: 'Expired token' })); return; }
      res.end(JSON.stringify({ access_token: sessionToken, refresh_token: 'test-refresh', expires_in: 3600, token_type: 'bearer', user: { id: ids.customer, email: 'customer@example.com', email_confirmed_at: '2026-10-15T00:00:00Z', app_metadata: {}, user_metadata: {} } })); return;
    }
    calls.push({ url, method: req.method!, body: body ? JSON.parse(body) : {} });
    if (url.pathname === '/rest/v1/staff_roles') { res.end(JSON.stringify(url.searchParams.get('user_id') === `eq.${ids.staff}` ? [{ role: 'staff' }] : url.searchParams.get('user_id') === `eq.${ids.owner}` ? [{role:'owner'}] : [])); return; }
    if(url.pathname==='/rest/v1/paystack_test_refunds'){
      res.end(JSON.stringify(refunds.filter(row=>(!url.searchParams.get('id')||url.searchParams.get('id')===`eq.${row.id}`)&&(!url.searchParams.get('run_id')||url.searchParams.get('run_id')===`eq.${row.run_id}`)&&(!url.searchParams.get('payment_reference')||url.searchParams.get('payment_reference')===`eq.${row.payment_reference}`)&&(!url.searchParams.get('customer_id')||url.searchParams.get('customer_id')===`eq.${row.customer_id}`))));return;
    }
    if(url.pathname==='/rest/v1/rpc/reserve_paystack_test_refund'){
      const input=JSON.parse(body);assert.equal(input.actor,ids.owner);assert.equal(input.target_run,refundRun);
      const previous=refunds[0],row=previous??{id:input.new_id,run_id:refundRun,payment_reference:'buyam-99999999-9999-4999-8999-999999999999',customer_id:ids.customer,actor_id:ids.owner,transaction_id:'12345',amount_minor:10000,currency:'NGN',provider_id:null,status:'uncertain',version:0,created_at:new Date().toISOString(),checked_at:null};
      if(!previous)refunds.push(row);res.end(JSON.stringify({refund:row,created:!previous}));return;
    }
    if(url.pathname==='/rest/v1/rpc/finish_paystack_test_refund'){
      const {target_refund,expected_version,proof}=JSON.parse(body),row=refunds.find(row=>row.id===target_refund);
      if(row.version===expected_version&&row.status!=='processed')Object.assign(row,{provider_id:proof.id,status:proof.status,version:row.version+1,checked_at:new Date().toISOString()});res.end(JSON.stringify(row));return;
    }
    if(url.pathname==='/paystack/refund'&&req.method==='POST'){
      refundPosts++;assert.equal(JSON.parse(body).amount,10000);
      // Simulate a provider that accepted the POST but lost its response.
      if(refundTimeout){res.writeHead(502);res.end('{}');return;}
    }
    if(url.pathname==='/paystack/refund'&&req.method==='GET'){
      const row=refunds[0];res.end(JSON.stringify({status:true,data:[{id:987,transaction:12345,domain:'test',amount:10000,currency:'NGN',status:'processed',merchant_note:`BuyAm TEST refund ${row.id}`}]}));return;
    }
    if (url.pathname === '/rest/v1/workflow_settings') {res.end(JSON.stringify([{version:0,shipping:null,review:null}]));return;}
    if (url.pathname === '/rest/v1/orders') {res.end(JSON.stringify(storedOrders.filter(row=>!url.searchParams.get('customer_id')||url.searchParams.get('customer_id')===`eq.${row.customer_id}`).map(document=>({document}))));return;}
    if (['/rest/v1/inbox_reads','/rest/v1/staff_activity'].includes(url.pathname)){res.end('[]');return;}
    if (url.pathname === '/rest/v1/paystack_test_payments'){
      if(req.method==='HEAD'){res.setHeader('Content-Range',`*/${payments.length}`);res.end();return;}
      const row=payments.find(p=>(!url.searchParams.get('reference')||url.searchParams.get('reference')===`eq.${p.reference}`)&&(!url.searchParams.get('customer_id')||url.searchParams.get('customer_id')===`eq.${p.customer_id}`)&&(!url.searchParams.get('order_id')||url.searchParams.get('order_id')===`eq.${p.order_id}`));
      if(req.method==='PATCH'&&row&&(!url.searchParams.get('status')||url.searchParams.get('status')===`eq.${row.status}`))Object.assign(row,JSON.parse(body));
      res.end(JSON.stringify(row?[row]:[]));return;
    }
    if(url.pathname==='/rest/v1/rpc/claim_paystack_rechecks'){
      res.end(JSON.stringify(payments.filter(p=>p.status==='pending').slice(0,3).map(p=>({reference:p.reference,lease:'test-lease'}))));return;
    }
    if(url.pathname==='/rest/v1/rpc/settle_paystack_recheck'){res.end('true');return;}
    if(url.pathname==='/rest/v1/rpc/reserve_paystack_test'){
      const input=JSON.parse(body),o=storedOrders.find(row=>row.id===input.target_order&&row.customer_id===input.actor);
      if(!o){res.writeHead(400);res.end('{}');return;}
      const previous=payments.find(p=>p.order_id===o.id&&['initializing','pending','success','review_required'].includes(p.status));
      const p=previous??{reference:input.new_reference,order_id:o.id,customer_id:o.customer_id,quote_revision:o.quote_revision,amount_minor:o.total_minor,currency:'NGN',email:storedQuote.email,status:'initializing',authorization_url:null,created_at:new Date().toISOString()};
      if(!previous)payments.push(p);res.end(JSON.stringify({payment:p,created:!previous}));return;
    }
    if(url.pathname==='/rest/v1/rpc/finish_paystack_test'){
      const {proof}=JSON.parse(body),p=payments.find(row=>row.reference===proof.reference);
      if(p&&!['success','review_required'].includes(p.status))Object.assign(p,{status:proof.status==='success'?'success':'pending',provider_id:proof.id,verified_at:new Date().toISOString()});res.end(JSON.stringify(p));return;
    }
    if(url.pathname==='/paystack/transaction/initialize'){
      initializes++;const input=JSON.parse(body),p=payments.find(row=>row.reference===input.reference);
      assert.equal(input.amount,String(p.amount_minor));assert.equal(input.currency,'NGN');
      res.end(JSON.stringify({status:true,data:{reference:input.reference,authorization_url:'https://checkout.paystack.com/qa-checkout'}}));return;
    }
    if(url.pathname.startsWith('/paystack/transaction/verify/')){
      verifies++;const p=payments.find(row=>row.reference===url.pathname.split('/').at(-1));res.end(JSON.stringify({status:true,data:{id:12345,reference:p.reference,amount:p.amount_minor,currency:p.currency,domain:'test',status:'success',customer:{email:p.email}}}));return;
    }
    if(url.pathname==='/rest/v1/rpc/browse_records'){
      const input=JSON.parse(body),records=(input.record_kind==='quotes'?[storedQuote]:storedOrders).filter(row=>input.staff_scope||row.customer_id===input.actor);
      const result=localRecordPage(records,input.record_kind,{page:input.page_number,search:input.search_text,status:input.state_filter,queue:input.lane_filter,attention:input.attention_only,history:input.history_filter},input.staff_scope);
      res.end(JSON.stringify({...result,related_quotes:[storedQuote],related_orders:storedOrders}));return;
    }
    if(url.pathname==='/rest/v1/rpc/revoke_quote_links'){
      const input=JSON.parse(body);if(input.actor!==storedQuote.customer_id&&input.actor!==ids.staff){res.writeHead(400);res.end('{}');return;}
      if(!storedQuote.links_revoked_at){if(input.expected_version!==storedQuote.state_version){res.writeHead(409);res.end('{}');return;}storedQuote.links_revoked_at=new Date().toISOString();storedQuote.state_version++;}res.end('null');return;
    }
    if(url.pathname==='/rest/v1/rpc/consume_usage'){
      const input=JSON.parse(body);if(input.actor===ids.staff){res.writeHead(500);res.end('{}');return;}
      res.end(JSON.stringify({allowed:false,retry_after:42}));return;
    }
    if(url.pathname==='/rest/v1/rpc/submit_quotation'){
      const input=JSON.parse(body),previous=submissions.find(row=>row.customer_id===input.actor&&row.request_id===input.submission_id);
      if(previous){res.end(JSON.stringify({id:previous.quote_id,status:storedQuote.status,replayed:true,conflict:previous.request_hash!==input.content_hash}));return;}
      storedQuote={...input.new_quote,review_wait_seconds:180,review_started_at:input.new_quote.created_at};
      submissions.push({customer_id:input.actor,request_id:input.submission_id,request_hash:input.content_hash,quote_id:storedQuote.id});
      res.end(JSON.stringify({id:storedQuote.id,status:'requested',replayed:false}));return;
    }
    if(url.pathname==='/rest/v1/quote_submissions'){
      res.end(JSON.stringify(submissions.filter(row=>url.searchParams.get('customer_id')===`eq.${row.customer_id}`&&url.searchParams.get('request_id')===`eq.${row.request_id}`)));return;
    }
    if (url.pathname === '/rest/v1/rpc/commit_workflow'){const input=JSON.parse(body);for(const change of input.quote_changes)storedQuote=change.record;for(const change of input.order_changes)storedOrders.push(change.record);res.end('null');return;}
    if (url.pathname === '/rest/v1/quotes') {
      if (req.method === 'POST') { res.end(JSON.stringify([{ id: quoteId, status: 'requested' }])); return; }
      if (url.searchParams.get('customer_id') === `eq.${ids.other}` || url.searchParams.get('or')?.includes('0000000000')) { res.end('[]'); return; }
      if (req.method === 'PATCH') { res.end(JSON.stringify([{ id: quoteId, status: 'accepted' }])); return; }
      res.end(JSON.stringify([storedQuote])); return;
    }
    res.writeHead(404); res.end('{}');
  });
  provider.listen(0, '127.0.0.1'); await once(provider, 'listening');
  const providerPort = (provider.address() as { port: number }).port;
  const portProbe = createServer(); portProbe.listen(0, '127.0.0.1'); await once(portProbe, 'listening');
  const port = (portProbe.address() as { port: number }).port; await new Promise<void>(resolve => portProbe.close(() => resolve()));
  const origin = `http://127.0.0.1:${port}`;
  const app = spawn(process.execPath, ['--import',pathToFileURL(resolve('tests/integration/paystack-fetch-fixture.mjs')).href,'node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, CRON_SECRET:'reconciliation-fixture-secret-only-32',PAYSTACK_SECRET_KEY:'sk_test_fixture_only',BUYAM_TEST_PROVIDER_ORIGIN:`http://127.0.0.1:${providerPort}`, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${providerPort}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-publishable', SUPABASE_URL: `http://127.0.0.1:${providerPort}`, SUPABASE_PUBLISHABLE_KEY: 'test-publishable', SUPABASE_SERVICE_ROLE_KEY: 'test-service', APP_ORIGIN: origin, RESEND_API_KEY: '', EMAIL_FROM: '', ADMIN_API_KEY: 'legacy-shared-key-that-must-never-work' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = ''; app.stdout.on('data', chunk => { log += chunk; }); app.stderr.on('data', chunk => { log += chunk; });
  const api = (path: string, token?: string, init: RequestInit = {}) => fetch(`${origin}${path}`, { ...init, redirect: 'manual', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json',...(path==='/api/v1/quotes'&&init.method==='POST'?{'Idempotency-Key':randomUUID()}:{}), ...init.headers } });
  try {
    for (let i = 0; ; i++) {
      try { if ((await api('/login')).status === 200) break; } catch {}
      if (i > 100 || app.exitCode !== null) throw new Error(`Test server did not start: ${log}`);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const refundPath='/api/v1/payments/paystack/refunds',refundStart={method:'POST',body:JSON.stringify({action:'start',run:refundRun})};
    assert.equal((await api(refundPath,undefined,refundStart)).status,401);
    for(const role of ['customer','staff'])assert.equal((await api(refundPath,role,refundStart)).status,403);
    assert.equal((await api(refundPath,'owner',{...refundStart,headers:{Origin:'https://evil.example'}})).status,403);
    assert.equal(refundPosts,0);
    assert.equal((await api(refundPath,'owner',refundStart)).status,400);assert.equal(refundPosts,1);
    const repeated=await Promise.all([api(refundPath,'owner',refundStart),api(refundPath,'owner',refundStart)]);
    for(const result of repeated){assert.equal(result.status,200);assert.equal((await result.json()).status,'uncertain');}assert.equal(refundPosts,1);
    const ownRefund=await (await api(`${refundPath}?run=${refundRun}`,'customer')).json();assert.equal(ownRefund.length,1);assert.equal(ownRefund[0].actor_id,undefined);assert.equal(ownRefund[0].transaction_id,undefined);
    assert.deepEqual(await(await api(`${refundPath}?run=${refundRun}`,'other')).json(),[]);
    assert.equal((await api(`${refundPath}?run=${refundRun}&scope=owner`,'staff')).status,403);
    const refundCheck=await api(refundPath,'owner',{method:'POST',body:JSON.stringify({action:'check',id:refunds[0].id})});assert.equal(refundCheck.status,200);assert.equal((await refundCheck.json()).status,'processed');assert.equal(refundPosts,1);
    const refundEvent=JSON.stringify({event:'refund.pending',data:{transaction_reference:refunds[0].payment_reference,domain:'test'}});
    const refundSignature=createHmac('sha512','sk_test_fixture_only').update(refundEvent).digest('hex');
    assert.equal((await api('/api/v1/payments/paystack/webhook',undefined,{method:'POST',headers:{'x-paystack-signature':refundSignature},body:refundEvent})).status,200);assert.equal(refunds[0].status,'processed');assert.equal(refundPosts,1);
    assert.equal((await api('/api/v1/demo/quotes', undefined, {method:'POST',body:'{}'})).status, 404);
    assert.equal((await api('/api/v1/demo/orders')).status, 404);
    assert.equal((await api('/api/v1/demo/orders', undefined, {method:'POST',body:'{}'})).status, 404);
    assert.equal((await api('/api/v1/demo/checkout', undefined, {method:'POST',body:'{}'})).status, 404);
    assert.equal((await api('/api/v1/demo/cancellations', undefined, {method:'POST',body:'{}'})).status, 404);
    assert.equal((await api('/api/v1/demo/inbox')).status, 404);
    assert.equal((await api('/api/v1/demo/inbox', undefined, {method:'POST',body:'{}'})).status, 404);
    assert.equal((await api('/account/updates')).status, 307);
    assert.equal((await api('/admin/orders')).status, 307);
    assert.equal((await api('/admin/overview')).status, 307);
    assert.equal((await api('/api/v1/products/import',undefined,{method:'POST',body:JSON.stringify({url:'https://www.amazon.com/dp/B09XS7JWHH'})})).status,401);
    const lookupBody=JSON.stringify({url:'https://www.amazon.com/dp/B09XS7JWHH'});
    const throttled=await api('/api/v1/products/import','customer',{method:'POST',body:lookupBody});assert.equal(throttled.status,429);assert.equal(throttled.headers.get('Retry-After'),'42');
    assert.equal((await api('/api/v1/products/import','staff',{method:'POST',body:lookupBody})).status,503,'Quota outage must fail before store/provider access');
    assert.equal((await api('/account')).status, 307);
    assert.equal((await api('/admin')).status, 307);
    assert.equal((await api('/api/v1/admin/review-settings')).status,401);
    assert.equal((await api('/api/v1/admin/review-settings',undefined,{method:'POST',body:'{}'})).status,401);
    assert.equal((await api('/api/v1/admin/pricing')).status,401);
    assert.equal((await api('/api/v1/admin/exchange-rate')).status,401);
    assert.equal((await api('/api/v1/products/import-jobs')).status,401);
    assert.equal((await api('/api/v1/products/import-jobs',undefined,{method:'POST',body:'{}'})).status,401);
    assert.equal((await api('/api/v1/admin/exchange-rate','customer')).status,403);
    assert.equal((await api('/api/v1/admin/pricing','customer')).status,403);
    assert.equal((await api('/api/v1/admin/pricing','staff',{method:'POST',body:'{}'})).status,403);
    assert.equal((await api('/api/v1/products/estimate',undefined,{method:'POST',body:'{}'})).status,401);
    assert.equal((await api('/api/v1/admin/packages')).status,401);
    assert.equal((await api('/api/v1/admin/packages','customer')).status,403);
    assert.equal((await api('/api/v1/admin/packages',undefined,{method:'POST',body:'{}'})).status,401);
    assert.equal((await api('/api/v1/admin/packages','customer',{method:'POST',body:'{}'})).status,403);
    assert.equal((await api('/api/v1/admin/shipping')).status,401);
    assert.equal((await api('/api/v1/admin/shipping',undefined,{method:'POST',body:JSON.stringify({rate_usd:10})})).status,401);
    assert.equal((await api('/api/v1/quotes')).status, 401);
    assert.equal((await api('/api/v1/admin/quotes')).status, 401);
    assert.equal((await api('/api/v1/admin/quotes', 'legacy-shared-key-that-must-never-work')).status, 401);
    assert.equal((await api('/api/v1/admin/quotes', 'customer')).status, 403, 'user metadata must not grant roles');
    assert.equal((await api('/api/v1/admin/quotes', 'staff')).status, 200);
    assert.equal((await api('/api/v1/quotes', 'unverified')).status, 403);
    const payload = { url: 'https://www.amazon.com/dp/test', product: 'Shoe', quantity: 1, delivery:fixtureDelivery,address: 'Lagos Nigeria', email: 'spoof@example.com', customer_id: ids.other };
    assert.equal((await api('/api/v1/quotes','customer',{method:'POST',body:JSON.stringify({...payload,delivery:undefined})})).status,400);
    assert.equal((await api('/api/v1/quotes','customer',{method:'POST',body:JSON.stringify({...payload,delivery:{...fixtureDelivery,phone:'bad'}})})).status,400);
    const submissionKey=randomUUID();
    const created = await api('/api/v1/quotes', 'customer', { method: 'POST',headers:{'Idempotency-Key':submissionKey}, body: JSON.stringify(payload) });
    assert.equal(created.status, 201);
    const newRequest=await created.json();quoteId=newRequest.id;
    assert.match(newRequest.token, /^[a-f0-9]{64}$/);
    const insert=calls.find(call=>call.url.pathname==='/rest/v1/rpc/submit_quotation')!.body.new_quote as any;
    assert.equal(insert.delivery.phone,'+2348012345678');assert.equal(insert.address,'14 Synthetic Example Street, Ikeja, Lagos, Nigeria');assert.notEqual(insert.address,payload.address);
    assert.equal(insert.customer_id, ids.customer); assert.equal(insert.email, 'customer@example.com');
    assert.match(String(insert.access_hash), /^[a-f0-9]{64}$/);
    const retry=await api('/api/v1/quotes','customer',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify(payload)});assert.equal(retry.status,200);const replay=await retry.json();assert.equal(replay.id,quoteId);assert.equal(replay.token,undefined);assert.equal(submissions.length,1);
    assert.equal((await api('/api/v1/quotes','customer',{method:'POST',headers:{'Idempotency-Key':submissionKey},body:JSON.stringify({...payload,quantity:2})})).status,409);
    const recovered=await api(`/api/v1/quotes/submissions?request=${submissionKey}`,'customer');assert.equal((await recovered.json()).id,quoteId);
    assert.equal((await api(`/api/v1/quotes/submissions?request=${submissionKey}`,'other')).status,404);
    assert.equal((await api('/api/v1/quotes','customer',{method:'POST',headers:{'Idempotency-Key':''},body:JSON.stringify(payload)})).status,400);
    const before = calls.length;
    assert.equal((await api('/api/v1/quotes', 'customer', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: JSON.stringify(payload) })).status, 403);
    assert.equal(calls.length, before, 'cross-origin mutation must not reach the database');
    assert.equal((await(await api(`/api/v1/quotes?id=${quoteId}`, 'customer')).json()).delivery.phone,'+2348012345678');
    assert.equal((await api(`/api/v1/quotes?id=${quoteId}`, 'other')).status, 404);
    const list = await api('/api/v1/quotes', 'customer'); assert.equal(list.status, 200);
    assert.equal(calls.at(-1)!.url.searchParams.get('customer_id'), `eq.${ids.customer}`);
    const approval = await api('/api/v1/admin/quotes', 'staff', { method: 'POST', body: JSON.stringify({ id: quoteId, expectedVersion:0, fx:1600, breakdown:{product:10,usDelivery:0,international:0,customs:0,localDelivery:0,service:1} }) });
    assert.equal(approval.status,200);
    const approved=storedQuote;
    const approvalCommit=calls.filter(c=>c.url.pathname==='/rest/v1/rpc/commit_workflow').at(-1)!;
    const mail=(approvalCommit.body.quote_changes as any[])[0].notification;
    assert.equal(mail.subject,'Your BuyAm quotation is ready');assert.match(mail.body,/#([a-f0-9]{64})$/);
    assert.ok(!calls.some(c=>c.url.pathname==='/rest/v1/email_outbox'),'Approval must enqueue in its workflow transaction');
    assert.equal(approved.approved_by,ids.staff);assert.equal(approved.total_minor,1760000);assert.equal(approved.revision,1);
    assert.equal((await api('/api/v1/accept','other',{method:'POST',body:JSON.stringify({id:quoteId,revision:1})})).status,400);
    assert.equal((await api('/api/v1/accept','customer',{method:'POST',body:JSON.stringify({id:quoteId,revision:1})})).status,200);
    assert.equal(storedOrders[0].delivery.phone,'+2348012345678');assert.equal(storedOrders[0].delivery.recipient_name,'Test Recipient');
    assert.equal(storedOrders.length,1);assert.equal(storedOrders[0].payment,'not_started');
    assert.equal((await api('/api/v1/accept','customer',{method:'POST',body:JSON.stringify({id:quoteId,revision:1})})).status,400);
    const sharedQuote=await api(`/api/v1/quotes?id=${quoteId}`, newRequest.token);assert.equal(sharedQuote.status,200);assert.equal((await sharedQuote.json()).delivery,undefined,'Capability-only response must not expose contact details');
    assert.match(calls.at(-1)!.url.searchParams.get('or')!, /continuation_hash\.eq\..*expires_at\.gt\./);
    assert.equal((await api('/api/v1/quotes/link',undefined,{method:'POST',body:JSON.stringify({id:quoteId,version:storedQuote.state_version})})).status,401);
    assert.equal((await api('/api/v1/quotes/link','other',{method:'POST',body:JSON.stringify({id:quoteId,version:storedQuote.state_version})})).status,403);
    assert.equal((await api('/api/v1/quotes/link','customer',{method:'POST',body:JSON.stringify({id:quoteId,version:storedQuote.state_version})})).status,200);
    assert.equal((await api(`/api/v1/quotes?id=${quoteId}`,newRequest.token)).status,404);
    assert.equal((await api(`/api/v1/quotes?id=${quoteId}`,'customer')).status,200);

    assert.equal((await api('/api/v1/admin/shipping','staff',{method:'POST',body:'{}'})).status,403);
    assert.equal((await api('/api/v1/orders','other')).status,200);
    assert.deepEqual(await (await api('/api/v1/orders','other')).json(),[]);
    assert.equal((await api('/api/v1/quotes/actions','other',{method:'POST',body:JSON.stringify({id:quoteId,action:'reply',expectedVersion:0,text:'Other customer'})})).status,400);
    const pagedOwn=await(await api('/api/v1/quotes?paged=true','customer')).json();assert.equal(pagedOwn.total,1);assert.equal(pagedOwn.rows[0].access_hash,undefined);
    assert.equal((await(await api('/api/v1/quotes?paged=true','other')).json()).total,0);
    assert.equal((await api('/api/v1/admin/quotes?paged=true','customer')).status,403);
    const pagedOrders=await(await api('/api/v1/orders?paged=true','customer')).json();assert.equal(pagedOrders.rows[0].operations,undefined);
    assert.equal((await api('/api/v1/orders?paged=true&page=-1','customer')).status,400);
    const savedOrder=storedOrders[0];
    assert.equal((await api('/api/v1/payments/paystack',undefined,{method:'POST',body:'{}'})).status,401);
    const startPayment=()=>api('/api/v1/payments/paystack','customer',{method:'POST',body:JSON.stringify({order:savedOrder.id,version:savedOrder.version,revision:savedOrder.quote_revision,amount:1,email:'spoof@example.com'})});
    const checkout=await startPayment();assert.equal(checkout.status,200);const checkoutData=await checkout.json();assert.match(checkoutData.url,/^https:\/\/checkout.paystack.com\//);assert.equal(payments[0].amount_minor,1760000);
    assert.equal((await startPayment()).status,200);assert.equal(initializes,1,'A lost checkout response reuses its reference and URL');
    const paymentList=await(await api(`/api/v1/payments/paystack?order=${savedOrder.id}`,'customer')).json();assert.ok(!('email' in paymentList.payment));assert.ok(!('customer_id' in paymentList.payment));
    const wrongOwner=await api('/api/v1/payments/paystack','other',{method:'POST',body:JSON.stringify({action:'verify',reference:checkoutData.reference})});assert.equal(wrongOwner.status,400);
    assert.equal((await api('/api/v1/admin/payments','customer')).status,403);
    assert.equal((await api('/api/v1/admin/payments')).status,401);
    const staffPayments=await api('/api/v1/admin/payments','staff');assert.equal(staffPayments.status,200);
    const staffPaymentBody=await staffPayments.json();assert.equal(staffPaymentBody.total,1);assert.ok(!JSON.stringify(staffPaymentBody).includes(payments[0].email));assert.ok(!JSON.stringify(staffPaymentBody).includes('authorization_url'));
    assert.equal((await api('/api/internal/payments/reconcile')).status,401);
    assert.equal((await api('/api/internal/payments/reconcile','staff')).status,401);
    const paymentRecovery=await api('/api/internal/payments/reconcile',undefined,{headers:{Authorization:'Bearer reconciliation-fixture-secret-only-32'}});
    assert.equal(paymentRecovery.status,200);assert.equal((await paymentRecovery.json()).checked,1);assert.equal(payments[0].status,'success');
    const hook=JSON.stringify({event:'charge.success',data:{reference:checkoutData.reference,amount:1}});
    assert.equal((await api('/api/v1/payments/paystack/webhook',undefined,{method:'POST',body:hook})).status,401);
    const signature=createHmac('sha512','sk_test_fixture_only').update(hook).digest('hex');
    for(let i=0;i<2;i++)assert.equal((await api('/api/v1/payments/paystack/webhook',undefined,{method:'POST',headers:{'x-paystack-signature':signature},body:hook})).status,200);
    assert.equal(payments[0].status,'success');assert.equal(verifies,1,'Duplicate webhook is idempotent');
    const receipt=await api('/api/v1/payments/paystack','customer',{method:'POST',body:JSON.stringify({action:'verify',reference:checkoutData.reference})});assert.equal(receipt.status,200);assert.equal((await receipt.json()).test,true);
    assert.equal(savedOrder.payment,'not_started');assert.equal(savedOrder.stage,'awaiting_payment','Provider sandbox success must not begin real purchasing');
    const confirmed = await api('/auth/confirm?type=signup&token_hash=valid-signup&next=https://evil.example');
    assert.equal(confirmed.status, 307); assert.equal(confirmed.headers.get('location'), `${origin}/account`);
    assert.match(confirmed.headers.get('cache-control')!, /no-store/);
    const cookies = confirmed.headers.getSetCookie();
    assert.ok(cookies.length > 0); assert.ok(cookies.some(value => /HttpOnly/i.test(value))); assert.ok(cookies.some(value => /SameSite=Lax/i.test(value)));
    const cookieHeader = cookies.map(value => value.split(';')[0]).join('; ');
    const account = await api('/account', undefined, { headers: { Cookie: cookieHeader } });
    assert.equal(account.status, 200); assert.match(await account.text(), /My overview/);
    const profile=await api('/account?view=account',undefined,{headers:{Cookie:cookieHeader}});
    assert.equal(profile.status,200);assert.match(await profile.text(),/customer@example.com/);
    assert.equal(calls.at(-1)!.url.searchParams.get('customer_id'), `eq.${ids.customer}`);
    assert.equal((await api('/auth/confirm?type=recovery&token_hash=expired')).status, 307);
    assert.equal((await api('/auth/callback?next=https://evil.example')).headers.get('location'), `${origin}/login?error=link`);
    const mismatchedRecovery=await api('/auth/callback?code=fixture-code-without-browser-verifier&next=/account/password');
    assert.equal(mismatchedRecovery.headers.get('location'),`${origin}/login?error=browser`);
    assert.match(mismatchedRecovery.headers.get('cache-control')??'',/(?:^|,\s*)no-store(?:,|$)/);
    assert.equal(mismatchedRecovery.headers.get('referrer-policy'),'no-referrer');
    const recoveryPage=await api('/login?error=browser');
    const recoveryHTML=await recoveryPage.text();
    assert.match(recoveryHTML,/We couldn’t match that link/);
    assert.doesNotMatch(recoveryHTML,/fixture-code-without-browser-verifier/);
  } finally {
    app.kill('SIGTERM'); await once(app, 'exit');
    await new Promise<void>(resolve => provider.close(() => resolve()));
  }
});

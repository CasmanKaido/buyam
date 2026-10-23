import test from 'node:test';
import assert from 'node:assert/strict';
import {createPaystackRefund,discoverPaystackRefund,fetchPaystackRefund,refundNote,refundProof} from '../lib/paystack-refund.ts';
const saved={id:'11111111-1111-4111-8111-111111111111',payment_reference:'buyam-22222222-2222-4222-8222-222222222222',transaction_id:'1234',amount_minor:10000,currency:'NGN' as const};
const data={id:99,transaction:1234,domain:'test',currency:'NGN',amount:10000,status:'pending',merchant_note:refundNote(saved.id)};
test('refund proof binds sandbox, amount, currency, transaction and durable operation identity',()=>{
 assert.equal(refundProof(data,saved).id,'99');
 assert.equal(refundProof({...data,transaction:{id:1234,domain:'test',reference:saved.payment_reference}},saved).transaction_id,'1234');
 for(const patch of [{domain:'live'},{amount:100},{amount:'10000'},{currency:'USD'},{transaction:4321},{merchant_note:'wrong'},{status:'success'},{id:0},{id:9007199254740992},{transaction:{id:1234,domain:'live',reference:saved.payment_reference}},{transaction:{id:1234,domain:'test',reference:'wrong'}}])assert.throws(()=>refundProof({...data,...patch},saved));
});
test('refund creation sends one persisted full TEST amount; timeout/invalid response never retries',async()=>{
 let attempts=0;
 const transport:typeof fetch=async(url,init)=>{
  attempts++;assert.equal(String(url),'https://api.paystack.co/refund');assert.equal(init?.method,'POST');assert.equal(init?.redirect,'error');
  assert.deepEqual(JSON.parse(String(init?.body)),{transaction:saved.payment_reference,amount:10000,currency:'NGN',merchant_note:refundNote(saved.id)});
  throw new Error('SECRET_PRIVATE_PROVIDER_MESSAGE');
 };
 await assert.rejects(()=>createPaystackRefund(saved,'sk_test_example',transport),e=>e instanceof Error&&!e.message.includes('SECRET_PRIVATE'));assert.equal(attempts,1);
 await assert.rejects(()=>createPaystackRefund(saved,'sk_live_example',transport),/test keys/);assert.equal(attempts,1);
 assert.equal((await createPaystackRefund(saved,'sk_test_example',async()=>Response.json({status:true,data}))).status,'pending');
});
test('refund status check validates returned provider ID and cannot issue POST',async()=>{
 const transport:typeof fetch=async(url,init)=>{assert.equal(String(url),'https://api.paystack.co/refund/99');assert.notEqual(init?.method,'POST');return Response.json({status:true,data})};
 assert.equal((await fetchPaystackRefund(saved,'99','sk_test_example',transport)).id,'99');
 await assert.rejects(()=>fetchPaystackRefund(saved,'98','sk_test_example',async()=>Response.json({status:true,data})),/different refund/);
 await assert.rejects(()=>fetchPaystackRefund(saved,'../transactions','sk_test_example',transport));
});
test('uncertain refund discovery searches a bounded transaction list and never infers absence as safe retry',async()=>{
 const transport:typeof fetch=async(url,init)=>{const u=new URL(String(url));assert.equal(u.pathname,'/refund');assert.equal(u.searchParams.get('transaction'),'1234');assert.equal(u.searchParams.get('perPage'),'100');assert.notEqual(init?.method,'POST');return Response.json({status:true,data:[{...data,merchant_note:'unrelated'},data]})};
 assert.equal((await discoverPaystackRefund(saved,'sk_test_example',transport))?.id,'99');
 assert.equal(await discoverPaystackRefund(saved,'sk_test_example',async()=>Response.json({status:true,data:[]})),null);
 await assert.rejects(()=>discoverPaystackRefund(saved,'sk_test_example',async()=>Response.json({status:true,data:[data,data]})),/manual review/);
 await assert.rejects(()=>discoverPaystackRefund(saved,'sk_test_example',async()=>Response.json({status:true,data:[{...data,amount:1}]})),/does not match/);
});

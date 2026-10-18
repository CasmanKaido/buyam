import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {paystackKey,checkoutUrl,webhookSignature,paymentProof,initializePaystack,verifyPaystack,type PaymentRecord} from '../lib/paystack.ts';
const reference='buyam-11111111-1111-4111-8111-111111111111';
const payment:PaymentRecord={reference,order_id:'22222222-2222-4222-8222-222222222222',customer_id:'customer',quote_revision:2,amount_minor:3201,currency:'NGN',email:'test@example.invalid',status:'initializing',authorization_url:null,provider_id:null,verified_at:null,created_at:'2026-10-17T00:00:00Z',provider_status:null};
test('Paystack sandbox refuses missing/live keys and unsafe checkout redirects',()=>{
 assert.throws(()=>paystackKey(''),/not configured/);assert.throws(()=>paystackKey('sk_live_secret'),/test keys/);
 assert.equal(paystackKey('sk_test_example'),'sk_test_example');
 for(const url of ['http://checkout.paystack.com/a','https://checkout.paystack.com.evil.test/a','https://user@checkout.paystack.com/a','https://checkout.paystack.com:444/a','javascript:alert(1)'])assert.throws(()=>checkoutUrl(url));
});
test('webhook signature authenticates exact raw bytes and handles malformed headers',()=>{
 const raw=Buffer.from('{ "event": "charge.success" }'),key='sk_test_test',signature=createHmac('sha512',key).update(raw).digest('hex');
 assert.ok(webhookSignature(raw,signature,key));assert.ok(!webhookSignature(Buffer.from('{"event":"charge.success"}'),signature,key));
 for(const value of [null,'','abc','x'.repeat(128),'0'.repeat(128)])assert.equal(webhookSignature(raw,value,key),false);
});
test('initialization sends only persisted kobo, currency, reference and billing email',async()=>{
 const transport:typeof fetch=async(url,init)=>{assert.equal(String(url),'https://api.paystack.co/transaction/initialize');assert.equal(init?.redirect,'error');const body=JSON.parse(String(init?.body));assert.equal(body.amount,'3201');assert.equal(body.currency,'NGN');assert.equal(body.email,payment.email);assert.equal(body.reference,reference);assert.match(body.callback_url,/\/payments\/paystack\/return\?order=/);return Response.json({status:true,data:{reference,authorization_url:'https://checkout.paystack.com/test'}})};
 assert.equal(await initializePaystack(payment,'http://127.0.0.1:3100','sk_test_test',transport),'https://checkout.paystack.com/test');
});
test('verification requires a matching reference and structured test proof; errors hide provider bodies',async()=>{
 const data={id:123,reference,amount:3201,currency:'NGN',status:'success',domain:'test',customer:{email:payment.email}};
 assert.equal(paymentProof(data).amount,3201);
 for(const change of [{domain:'live'},{amount:32.01},{customer:{}},{reference:'bad'}])assert.throws(()=>paymentProof({...data,...change}));
 await assert.rejects(()=>verifyPaystack(reference,'sk_test_test',async()=>Response.json({status:true,data:{...data,reference:'buyam-22222222-2222-4222-8222-222222222222'}})),/different payment reference/);
 await assert.rejects(()=>verifyPaystack(reference,'sk_test_test',async()=>Response.json({message:'PRIVATE_PROVIDER_VALUE'},{status:401})),error=>error instanceof Error&&!error.message.includes('PRIVATE_PROVIDER_VALUE'));
});

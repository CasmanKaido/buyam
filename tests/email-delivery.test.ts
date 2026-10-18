import test from 'node:test';
import assert from 'node:assert/strict';
import {deliverMailBatch,type MailJob} from '../lib/email-delivery.ts';
import {quotationMail} from '../lib/quotation-mail.ts';
const job:MailJob={id:'synthetic-job',recipient:'test@example.invalid',subject:'Test',body:'Synthetic message',sender:'Test <sender@example.invalid>',lease_token:'synthetic-lease'};
test('paused or incomplete email configuration cannot claim or send',async()=>{
 const store={claim:async()=>{throw new Error('must not claim');},settle:async()=>{throw new Error('must not settle');}};
 assert.deepEqual(await deliverMailBatch({enabled:false},store),{paused:true,processed:0});
 await assert.rejects(deliverMailBatch({enabled:true},store),/not configured/);
});
test('provider retry classifications never store private responses',async()=>{
 for(const [status,expected] of [[200,'sent'],[429,'retry'],[500,'retry'],[401,'failed'],[422,'failed']] as const){
  const outcomes:unknown[]=[];
  const result=await deliverMailBatch({enabled:true,key:'fake-key',sender:'sender@example.invalid'},{claim:async()=>[job],settle:async(...args)=>{outcomes.push(args);}},async(_url,init)=>{
   assert.equal(new Headers(init?.headers).get('Idempotency-Key'),job.id);
   assert.equal(JSON.parse(init?.body as string).from,job.sender);
   return Response.json({id:'synthetic-provider',private:'never store this'}, {status});
  });
  assert.equal(result.processed,1);assert.equal((outcomes[0] as unknown[])[1],expected);assert.ok(!JSON.stringify(outcomes).includes('never store'));
 }
});
test('network and malformed success remain retryable; database acknowledgement failure propagates',async()=>{
 for(const send of [async()=>{throw new Error('private network details');},async()=>Response.json({})]){
  let outcome='';await deliverMailBatch({enabled:true,key:'fake',sender:'sender@example.invalid'},{claim:async()=>[job],settle:async(_job,value)=>{outcome=value;}},send);
  assert.equal(outcome,'retry');
 }
 await assert.rejects(deliverMailBatch({enabled:true,key:'fake',sender:'sender@example.invalid'},{claim:async()=>[job],settle:async()=>{throw new Error('DB unavailable');}},async()=>Response.json({id:'synthetic'})),/DB unavailable/);
});
test('quotation email respects permanent link revocation and validates trusted input',()=>{
 const q={id:'synthetic',revision:1,status:'approved'};
 assert.ok(quotationMail(q,'a'.repeat(64),'https://buyam.example').body.endsWith('#'+'a'.repeat(64)));
 assert.ok(!quotationMail({...q,links_revoked_at:'2026-10-18'},'a'.repeat(64),'https://buyam.example').body.includes('#'));
 assert.throws(()=>quotationMail(q,'bad','https://buyam.example'));
 assert.throws(()=>quotationMail(q,'a'.repeat(64),'javascript:alert(1)'));
});

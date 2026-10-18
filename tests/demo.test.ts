import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoEnabled, demoCustomer } from '../lib/demo-config.ts';
import { withDemoStore, newDemoQuote, resetDemoStore } from '../lib/demo-store.ts';
import { recordStaffActivity } from '../lib/owner-overview.ts';

test('sample access is available only with an explicit development flag', () => {
  assert.equal(demoEnabled({NODE_ENV:'development',BUYAM_DEMO_MODE:'true'}),true);
  for (const env of [{NODE_ENV:'production',BUYAM_DEMO_MODE:'true'},{NODE_ENV:'test',BUYAM_DEMO_MODE:'true'},{NODE_ENV:'development'},{BUYAM_DEMO_MODE:'true'}]) assert.equal(demoEnabled(env),false);
});
test('local demo requests survive store reloads and reset affects only the demo file', () => {
  const original = { mode:process.env.BUYAM_DEMO_MODE, node:process.env.NODE_ENV, file:process.env.BUYAM_DEMO_FILE };
  const directory = mkdtempSync(join(tmpdir(),'buyam-demo-'));
  Object.assign(process.env,{NODE_ENV:'development',BUYAM_DEMO_MODE:'true',BUYAM_DEMO_FILE:join(directory,'demo.json')});
  try {
    const initial = withDemoStore(data => data.quotes);
    const past = new Date('2020-01-01T00:00:00Z');
    utimesSync(process.env.BUYAM_DEMO_FILE!,past,past);
    withDemoStore(data=>data.quotes);
    assert.equal(statSync(process.env.BUYAM_DEMO_FILE!).mtimeMs,past.getTime(),'polling must not rewrite the local store or trigger form reloads');
    assert.equal(initial.length,3); assert.deepEqual(new Set(initial.map(q=>q.status)),new Set(['requested','approved','accepted']));
    assert.ok(initial.every(q=>q.customer_id===demoCustomer.id));
    const created = withDemoStore(data => {
      const q=newDemoQuote({product:'Test item',url:'https://www.ebay.com/itm/test',email:demoCustomer.email,quantity:2,variation:'Black',address:'Sample address Lagos',customer_id:demoCustomer.id,access_hash:'a'.repeat(64)});
      data.quotes.unshift(q); return q;
    });
    const saved = withDemoStore(data=>data.quotes.find(q=>q.id===created.id));
    assert.equal(saved?.quantity,2); assert.equal(saved?.status,'requested');
    assert.equal(JSON.parse(readFileSync(process.env.BUYAM_DEMO_FILE!,'utf8')).quotes.length,4);
    created.product='Mutated outside transaction';
    assert.equal(withDemoStore(data=>data.quotes.find(q=>q.id===created.id)?.product),'Test item');
    const event={id:'event',actor_id:'staff',action:'Added customer update',entity:'order' as const,entity_id:'sample',product:'Sample',at:past.toISOString()};
    assert.throws(()=>withDemoStore(data=>{recordStaffActivity(data,event);throw new Error('Failed mutation')}),/Failed mutation/);
    assert.equal(withDemoStore(data=>data.staff_activity?.length),0,'failed mutations must not persist activity');
    withDemoStore(data=>recordStaffActivity(data,event));assert.equal(withDemoStore(data=>data.staff_activity?.[0].id),'event');
    withDemoStore(data=>{data.usage_counters=[{action:'quote',subject:demoCustomer.id,period:600,started:0,used:10}];data.quote_submissions=[{customer_id:demoCustomer.id,quote_id:created.id,request_id:'a',request_hash:'b'}]});
    resetDemoStore();assert.deepEqual(withDemoStore(data=>data.usage_counters),[]);assert.deepEqual(withDemoStore(data=>data.quote_submissions),[]); assert.equal(withDemoStore(data=>data.quotes.length),3);assert.deepEqual(withDemoStore(data=>data.staff_activity),[]);
    assert.equal(withDemoStore(data=>data.quotes.some(q=>q.id===created.id)),false);
    Object.assign(process.env,{NODE_ENV:'production'});
    assert.throws(()=>withDemoStore(data=>data.quotes),/unavailable/);
  } finally {
    for(const [key,value] of Object.entries({BUYAM_DEMO_MODE:original.mode,NODE_ENV:original.node,BUYAM_DEMO_FILE:original.file})) {
      if(value===undefined)delete process.env[key]; else process.env[key]=value;
    }
    rmSync(directory,{recursive:true,force:true});
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreIntakeDraft } from '../lib/intake-draft.ts';
const valid={url:'https://www.amazon.com/dp/EXAMPLE',product:'Headphones',quantity:2,variation:'Black',step:'delivery'};
test('intake restores only product fields and step, excluding private delivery/account fields',()=>{
 const restored=restoreIntakeDraft(JSON.stringify({...valid,address:'Private address',email:'customer@example.com',token:'secret'}));
 assert.deepEqual(restored,valid);assert.equal(restoreIntakeDraft(null),null);assert.equal(restoreIntakeDraft('{bad'),null);
});
test('a saved draft cannot skip required product validation or restore an unsafe URL',()=>{
 for(const patch of [{url:'https://amazon.com.evil.example/item'},{url:'http://amazon.com/item'},{quantity:0},{quantity:1.5},{quantity:101},{product:''},{step:'payment'},{variation:'x'.repeat(501)}])assert.equal(restoreIntakeDraft(JSON.stringify({...valid,...patch})),null);
 assert.ok(restoreIntakeDraft(JSON.stringify({...valid,product:'',step:'product'})));
});

import test from 'node:test';import assert from 'node:assert/strict';import {sharedQuoteAccess} from '../lib/quote-access.ts';
const q={access_hash:'original',continuation_hash:'approval',access_expires_at:'2026-10-25T00:00:00Z',links_revoked_at:null,expires_at:'2026-10-19T00:00:00Z'};
test('original and approval links expire independently and fail closed on missing dates',()=>{
 assert.equal(sharedQuoteAccess(q,'original',Date.parse('2026-10-20')),true);assert.equal(sharedQuoteAccess(q,'approval',Date.parse('2026-10-20')),false);
 assert.equal(sharedQuoteAccess(q,'original',Date.parse(q.access_expires_at)),false);assert.equal(sharedQuoteAccess(q,'approval',Date.parse(q.expires_at)),false);
 assert.equal(sharedQuoteAccess({...q,access_expires_at:undefined},'original',0),false);assert.equal(sharedQuoteAccess(q,'wrong',0),false);
});
test('revocation disables both link types regardless of future expiry',()=>{
 for(const token of ['original','approval'])assert.equal(sharedQuoteAccess({...q,links_revoked_at:'2026-10-18T00:00:00Z'},token,0),false);
});

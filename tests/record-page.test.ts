import test from 'node:test';import assert from 'node:assert/strict';import {pageQuery,localRecordPage} from '../lib/record-page.ts';
const records=Array.from({length:127},(_,i)=>({id:String(i).padStart(4,'0'),created_at:'2026-10-18T00:00:00Z',product:i===0?'Oldest special item':'Ordinary item',status:i===0?'requested':'approved',email:'customer@example.invalid'}));
const query=(values:Record<string,string>={})=>pageQuery(new URLSearchParams(values));
test('stable pages reach records beyond the old 100 row cutoff without duplicate ties',()=>{
 const ids=[];for(let page=1;page<=6;page++){const result=localRecordPage(records,'quotes',query({page:String(page)}),true);assert.equal(result.total,127);ids.push(...result.rows.map(row=>row.id));}
 assert.equal(new Set(ids).size,127);assert.equal(ids.length,127);assert.equal(ids.at(-1),'0000');assert.equal(localRecordPage(records,'quotes',query({page:'100'}),true).page,6);
});
test('search and status apply before pagination with literal punctuation and customer privacy',()=>{
 assert.equal(localRecordPage(records,'quotes',query({status:'requested'}),true).rows[0].id,'0000');
 assert.equal(localRecordPage(records,'quotes',query({search:'oldest item'}),true).rows[0].id,'0000');
 assert.equal(localRecordPage(records,'quotes',query({search:'customer@example.invalid'}),false).total,0);
 for(const search of ['%',"'); drop table quotes; --",'(_,*)'])assert.equal(localRecordPage(records,'quotes',query({search}),true).total,0);
 assert.equal(localRecordPage(records,'quotes',query({search:'no match'}),true).pages,1);
});
test('invalid page and query limits fail clearly',()=>{
 for(const page of ['0','-1','1.5','100001','abc'])assert.throws(()=>query({page}),/Invalid page/);
 assert.throws(()=>query({search:'x'.repeat(201)}),/200/);assert.throws(()=>query({queue:'fake'}),/Invalid record filter/);
});

import {randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {cp,mkdir,mkdtemp,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {once} from 'node:events';import {spawn} from 'node:child_process';
// Local-only browser fixture. The isolated route delays the first creation response after
// the actual app commits it. Reloading then exercises the real recovery hook.
if(!process.stdin.isTTY)throw new Error('Run this preview in an interactive terminal.');
const emailStatusReview=process.argv.includes('--email-status');
const quotePricingReview=process.argv.includes('--quote-pricing');
const lookupReview=process.argv.includes('--lookups'),estimateReview=process.argv.includes('--estimates'),packageReview=process.argv.includes('--packages')||estimateReview||quotePricingReview,pageReview=process.argv.includes('--pages'),linkReview=process.argv.includes('--links')||pageReview||packageReview||lookupReview||emailStatusReview;
const directory=await mkdtemp(join(tmpdir(),'buyam-submission-preview-')),fixture=join(directory,'app'),file=join(directory,'demo.json');await mkdir(fixture);
let app:ReturnType<typeof spawn>|undefined;
const portProbe=createServer();portProbe.listen(0,'127.0.0.1');await once(portProbe,'listening');const backendPort=(portProbe.address() as {port:number}).port;await new Promise<void>(resolve=>portProbe.close(()=>resolve()));

try{
 for(const path of ['app','lib','public','proxy.ts','package.json','tsconfig.json','next-env.d.ts'])await cp(path,join(fixture,path),{recursive:true});
 await symlink(join(process.cwd(),'node_modules'),join(fixture,'node_modules'),'dir');
 await writeFile(join(fixture,'next.config.mjs'),'export default {devIndicators:false};\n');
 const mailPreviewFile=join(directory,'email-status.json');
 if(emailStatusReview){
  await writeFile(mailPreviewFile,'[]');
  const storePath=join(fixture,'lib/email-outbox.ts'),store=await readFile(storePath,'utf8');
  await writeFile(storePath,"import {readFileSync} from 'node:fs';\n"+store.replace('const mode=emailDeliveryMode()',"const mode='paused' as const").replace('localEmailStatus([],query)',`localEmailStatus(JSON.parse(readFileSync(${JSON.stringify(mailPreviewFile)},'utf8')),query)`));
 }

 if(lookupReview){
  const jobsFile=join(directory,'lookup-jobs.json');await writeFile(jobsFile,'[]');
  await writeFile(join(fixture,'app/api/v1/products/import-jobs/route.ts'),`
import {randomUUID} from 'node:crypto';import {readFileSync,writeFileSync} from 'node:fs';
import {createPriceReceipt} from '../../../../../lib/price-receipt';import {receiptKey} from '../../../../../lib/cart-estimate';import {demoCustomer} from '../../../../../lib/demo-config';
const file=${JSON.stringify(jobsFile)};const read=()=>JSON.parse(readFileSync(file,'utf8'));const save=(rows:any[])=>writeFileSync(file,JSON.stringify(rows));
export async function POST(req:Request){const input=await req.json(),key=req.headers.get('Idempotency-Key'),rows=read();let job=rows.find((row:any)=>row.key===key);if(!job){job={id:randomUUID(),key,url:input.url,created:Date.now(),result:null};rows.push(job);save(rows)}return Response.json({id:job.id},{status:202})}
export async function GET(req:Request){const rows=read(),job=rows.find((row:any)=>row.id===new URL(req.url).searchParams.get('id'));if(!job)return Response.json({error:'Lookup not found'},{status:404});const elapsed=Date.now()-job.created,slow=job.url.endsWith('003'),status=slow||elapsed<15000?'queued':elapsed<35000?'running':'ready';if(status==='ready'&&!job.result){const product={url:job.url,store:'Amazon.com',title:'Synthetic saved lookup fan',variation:'Black · Standard unit',unit_price_minor:1000,currency:'USD',image:null,availability:'InStock',retrieved_at:new Date().toISOString(),source:'page'};job.result={...product,price_receipt:createPriceReceipt(product,demoCustomer.id,receiptKey())};save(rows)}return Response.json({id:job.id,url:job.url,status,result:job.result},{headers:{'Cache-Control':'no-store'}})}
`);
 }
 const origin=`http://127.0.0.1:${backendPort}`;
 const route=join(fixture,'app/api/v1/quotes/route.ts');
 const source=await readFile(route,'utf8');
 if(!linkReview)await writeFile(route,source.replace('if(q.conflict)',"if(!q.replayed){console.log('COMMITTED one quotation; response delayed for 30 seconds. Reload now.');await new Promise(resolve=>setTimeout(resolve,30000));}\n    if(q.conflict)"));
 app=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1','--port',String(backendPort)],{cwd:fixture,env:{...process.env,NODE_ENV:'development',BUYAM_DEMO_MODE:'true',BUYAM_DEMO_FILE:file,APP_ORIGIN:origin,SUPABASE_URL:'http://127.0.0.1:9',SUPABASE_PUBLISHABLE_KEY:'unusable-key',SUPABASE_SERVICE_ROLE_KEY:'unusable-key',RESEND_API_KEY:'',EMAIL_FROM:''},stdio:['ignore','pipe','pipe']});app.stdout!.on('data',chunk=>{if(String(chunk).includes('COMMITTED'))console.log(String(chunk).trim());});app.stderr!.resume();
 for(let i=0;;i++){try{if((await fetch(`http://127.0.0.1:${backendPort}/login`)).ok)break;}catch{}if(i>100||app.exitCode!==null)throw new Error('Preview failed to start');await new Promise(resolve=>setTimeout(resolve,100));}
 if(estimateReview){
  const importer=join(fixture,'app/api/v1/products/import/route.ts');const original=await readFile(importer,'utf8');
  await writeFile(importer,original.replace("import { retrieveProductWithProvider } from '../../../../../lib/product-import';", "const retrieveProductWithProvider=async(..._args:unknown[])=>({url:'https://www.amazon.com/dp/B0BUYAM001',store:'Amazon.com',title:'Synthetic QA portable fan',variation:'Black · Standard unit',image:null,unit_price_minor:1000,currency:'USD',availability:'InStock',retrieved_at:new Date().toISOString(),source:'page'});"));
 }
 if(packageReview){
  const api=async(path:string,payload?:unknown)=>{const response=await fetch(origin+path,payload?{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify(payload)}:undefined);const data=await response.json();if(!response.ok)throw new Error('Package fixture failed');return data;};
  const rate=await api('/api/v1/admin/shipping',{expectedVersion:0,rate_usd:10,method:'higher',divisor:5000,increment_kg:0.5});
  const item={url:'https://www.amazon.com/dp/B0BUYAM001',product:'QA portable fan',quantity:1,variation:'Black · Standard unit',unit_price_minor:1000,currency:'USD'};
  const request={items:[item],delivery:{recipient_name:'Test Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic Example Street',country:'NG'}};
  const source=await api('/api/v1/quotes',request);
  await api('/api/v1/admin/quotes',{id:source.id,expectedVersion:0,fx:1600,breakdown:{product:10,usDelivery:0,international:0,customs:0,localDelivery:0,service:1},shipping:{confirmed:true,settings_version:rate.version,lines:[{weight_kg:1.2,length_cm:30,width_cm:20,height_cm:10}]}});
  const pending=await api('/api/v1/quotes',{...request,items:[{...item,quantity:2}]});
  if(quotePricingReview){await api('/api/v1/admin/pricing',{expectedVersion:0,enabled:true,fx:1385,fx_valid_until:new Date(Date.now()+3600000).toISOString(),us_delivery_usd:2,customs_usd:3,local_delivery_usd:4,service_mode:'percentage',service_value:5,estimate_minutes:10});console.log(`Staff pricing fixture: ${origin}/admin. Pending quote ${pending.id}. Synthetic rules only; press Enter to remove.`);}
  if(estimateReview)await api('/api/v1/admin/packages',{quoteId:source.id,quoteVersion:1,line:0,action:'save',expectedVersion:null,confirmed:true,note:'Synthetic QA measurement of a standard single-unit package.'});
  if(estimateReview)console.log(`Estimate fixture: ${origin}/admin?view=rates and ${origin}/. Pricing unset; fake importer returns a signed synthetic item for B0BUYAM001. All contacts/rates in this fixture are synthetic. Press Enter to clean up.`);
  else console.log(`Package fixture: ${origin}/admin. Source ${source.id}. Save its standard package under Awaiting acceptance, then open the requested matching item to check prefill. Press Enter to clean up.`);
 }else if(linkReview){
  const result=await fetch(origin+'/api/v1/quotes',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({product:'QA shared quote links',url:'https://www.amazon.com/dp/BUYAMTEST',quantity:1,variation:'Black',delivery:{recipient_name:'Test Recipient',phone:'08012345678',state:'Lagos',city:'Ikeja',address_line:'14 Synthetic Example Street',country:'NG'}})});
  if(!result.ok)throw new Error('Link fixture creation failed');const quote=await result.json();
  if(emailStatusReview){
   const at=Date.now(),rows=Array.from({length:28},(_,index)=>({id:randomUUID(),quote_id:quote.id,quote_revision:1,status:index<3?'failed':index===3?'sent':index===4?'obsolete':'pending',attempts:index<3?index+1:index===3?1:0,next_attempt_at:new Date(at+60000).toISOString(),lease_until:null,last_result:index===0?'legacy_review_required':index===1?'retry_limit':index===2?'http_403':index===3?'accepted':null,created_at:new Date(at-index*60000).toISOString(),sent_at:index===3?new Date(at).toISOString():null}));
   await writeFile(mailPreviewFile,JSON.stringify(rows));console.log(`Email status fixture: ${origin}/admin/email-status?status=failed. All jobs are synthetic previews; no messages or provider calls. Press Enter to remove.`);
  }
  if(pageReview){const data=JSON.parse(await readFile(file,'utf8')),template=data.quotes.find((row:any)=>row.id===quote.id);for(let n=0;n<127;n++)data.quotes.push({...template,id:randomUUID(),product:n===0?'QA oldest searchable needle':'QA archive request '+n,created_at:new Date(Date.UTC(2000,0,1)+n*1000).toISOString()});await writeFile(file,JSON.stringify(data));console.log(`Record page fixture: ${origin}/account?view=quotes&page=999 and ${origin}/admin. Press Enter after review to clean up.`);}
if(lookupReview)console.log(`Lookup recovery fixture: ${origin}/. B0BUYAM001 queues/reads for35 seconds; B0BUYAM003 stays queued to test interruption. No store/provider calls. Press Enter after review.`);
else if(!pageReview&&!emailStatusReview)console.log(`Quote link fixture: ${origin}/quote/${quote.id}. Press Enter after review to verify and clean up.`);
 }else console.log(`Browser recovery fixture: ${origin}. Use a sample cart and synthetic contacts; press Enter to verify and clean up.`);
 await new Promise<void>((resolve,reject)=>{const finish=(error?:Error)=>{clearTimeout(timeout);process.stdin.pause();process.stdin.off('data',done);process.off('SIGTERM',stop);process.off('SIGINT',stop);error?reject(error):resolve();};const done=()=>finish(),stop=()=>finish(new Error('Preview interrupted'));const timeout=setTimeout(()=>finish(new Error('Preview timed out')),600000);process.stdin.resume();process.stdin.once('data',done);process.once('SIGTERM',stop);process.once('SIGINT',stop);});
 const data=JSON.parse(await readFile(file,'utf8'));const records=data.quote_submissions??[];
 if(records.length!==(packageReview?2:1)||data.quotes.filter((row:any)=>row.id===records[0].quote_id).length!==1)throw new Error('Expected exactly one browser fixture submission');
 console.log(packageReview?'PASS Disposable package fixture retained two quotation reservations.':'PASS Browser fixture saved exactly one quotation and one submission reservation.');
}finally{
 app?.kill('SIGTERM');if(app&&app.exitCode===null)await once(app,'exit');await rm(directory,{recursive:true,force:true});console.log('Disposable recovery preview removed.');
}

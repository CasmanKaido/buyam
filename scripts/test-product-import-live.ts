import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {createClient} from '@supabase/supabase-js';
import {retrieveProductWithProvider} from '../lib/product-import.ts';
import {providerDailyLimit} from '../lib/usage-policy.ts';

// Public product reads only. No Auth accounts, quotes, orders, email or payments.
// At most three provider attempts; retain global cost counters after testing.
const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!serviceKey||process.argv[2]!==new URL(url).hostname.split('.')[0])throw new Error('Pass the configured Supabase project ref explicitly.');
const useProvider=process.argv.includes('--provider');
if(useProvider&&!process.env.FIRECRAWL_API_KEY)throw new Error('Configure the server-only extraction key before a provider test.');
const client=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
const actor=randomUUID();let attempts=0;
const cases=[
 {label:'Amazon headphones',url:'https://www.amazon.com/dp/B09XS7JWHH'},
 {label:'eBay headphones',url:'https://www.ebay.com/itm/257203712796'},
 {label:'eBay selected shirt option',url:'https://www.ebay.com/itm/187451807882?var=695331286840'},
];
const rows:unknown[]=[];
try{
 for(const item of cases){
  const {data:quota,error}=await client.rpc('consume_usage',{usage_action:'import',actor});
  if(error||quota?.allowed!==true)throw new Error('Import quota unavailable');
  const diagnostics:{host:string;status:number|null;duration_ms:number;page_status?:number;listing_url?:string;source_url?:string}[]=[];
  const request:typeof fetch=async(input,init)=>{
   const host=new URL(String(input)).hostname,start=Date.now();
   try{
    const response=await fetch(input,init);
    const record:{host:string;status:number;duration_ms:number;page_status?:number;listing_url?:string;source_url?:string}={host,status:response.status,duration_ms:Date.now()-start};
    // Keep only selected public diagnostics, never provider bodies or headers.
    if(host==='api.firecrawl.dev'&&response.ok){const data=await response.clone().json().catch(()=>null);record.page_status=data?.data?.metadata?.statusCode;record.listing_url=data?.data?.json?.listing_url;record.source_url=data?.data?.metadata?.sourceURL;}
    diagnostics.push(record);return response;
   }catch{diagnostics.push({host,status:null,duration_ms:Date.now()-start});throw new Error('Product read failed');}
  };
  const product=await retrieveProductWithProvider(item.url,useProvider?process.env.FIRECRAWL_API_KEY:undefined,request,async()=>{
   if(attempts>=3)return false;
   const {data,error}=await client.rpc('consume_usage',{usage_action:'provider',actor,provider_daily:providerDailyLimit(process.env.FIRECRAWL_DAILY_LIMIT)});
   if(error||data?.allowed!==true)return false;attempts++;return true;
  });
  rows.push({label:item.label,product,diagnostics});
  console.log(`${item.label}: ${product.source}; title=${!!product.title}; price=${product.unit_price_minor!==null}; measurements=${product.measurements?.basis??'missing'}`);
 }
 await mkdir('.buyam',{recursive:true});
 await writeFile('.buyam/product-import-live.json',JSON.stringify({at:new Date().toISOString(),provider_attempts:attempts,rows},null,2)+'\n');
 console.log(`Saved public-only report. Provider attempts: ${attempts}/3.`);
}catch{console.error('Live import check failed; provider/account details suppressed.');process.exitCode=1;}
finally{
 const {error}=await client.from('usage_counters').delete().eq('subject',actor);
 if(error){console.error('Temporary account-scope counters need cleanup.');process.exitCode=1;}
}

import {createClient} from '@supabase/supabase-js';
import {runImportJob,type ImportJob} from '../lib/import-jobs.ts';
import {retrieveProductWithProvider} from '../lib/product-import.ts';
import {providerDailyLimit} from '../lib/usage-policy.ts';
try{
 if(process.env.PRODUCT_IMPORT_JOBS_ENABLED!=='true'||process.env.BUYAM_DEMO_MODE==='true'){console.log('Background product lookups are paused. No listing read.');process.exit(0);}
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Database is not configured');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 let stop=false;process.once('SIGINT',()=>{stop=true});process.once('SIGTERM',()=>{stop=true});
 do{
  const result=await runImportJob({
   async claim(){const {data,error}=await client.rpc('claim_product_import');if(error)throw new Error('Lookup claim failed');return data as ImportJob|null},
   async settle(job,product){const {data,error}=await client.rpc('settle_product_import',{job_id:job.id,claim_token:job.lease_token,product});if(error)throw new Error('Lookup completion failed');return data===true},
   async allowProvider(actor){const {data,error}=await client.rpc('consume_usage',{usage_action:'provider',actor,provider_daily:providerDailyLimit(process.env.FIRECRAWL_DAILY_LIMIT)});return !error&&data?.allowed===true},
  },(target,allow)=>retrieveProductWithProvider(target,process.env.FIRECRAWL_API_KEY,fetch,allow));
  if(result.processed)console.log(`Processed ${result.processed} product lookup; settled ${result.settled}.`);
  if(!process.argv.includes('--watch'))break;
  if(!result.processed&&!stop)await new Promise(resolve=>setTimeout(resolve,5000));
 }while(!stop);
}catch{console.error('Product lookup worker failed. No private job details displayed.');process.exitCode=1}

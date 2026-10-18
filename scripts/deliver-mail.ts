import {createClient} from '@supabase/supabase-js';
import {deliverMailBatch} from '../lib/email-delivery.ts';
try{
  const enabled=process.env.EMAIL_DELIVERY_ENABLED==='true'&&process.env.BUYAM_DEMO_MODE!=='true';
  if(!enabled){console.log('Email delivery is paused. No messages sent.');process.exit(0);}
  const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new Error('Database is not configured');
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const result=await deliverMailBatch({enabled,key:process.env.RESEND_API_KEY,sender:process.env.EMAIL_FROM},{
    async claim(sender){const {data,error}=await client.rpc('claim_email_jobs',{mail_sender:sender});if(error)throw new Error('Email claim failed');return data;},
    async settle(job,outcome,code){const {data,error}=await client.rpc('settle_email_job',{job_id:job.id,claim_token:job.lease_token,outcome,result_code:code});if(error||data!==true)throw new Error('Email completion failed');},
  });
  console.log(`Processed ${result.processed} email jobs.`);
}catch{console.error('Email worker failed. Inspect private outbox status before retrying.');process.exitCode=1;}

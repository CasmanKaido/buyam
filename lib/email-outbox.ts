import {createClient} from '@supabase/supabase-js';
import {isDemo} from './demo-config';
import {emailPageSize,emailStatusRow,localEmailStatus,type EmailStatusQuery,type EmailStatusRow} from './email-status';

export function emailDeliveryMode(){
 if(isDemo())return 'demo' as const;
 if(process.env.EMAIL_DELIVERY_ENABLED!=='true')return 'paused' as const;
 if(!process.env.RESEND_API_KEY||!process.env.EMAIL_FROM)return 'missing_configuration' as const;
 return 'enabled' as const;
}
export async function readEmailStatus(query:EmailStatusQuery){
 const mode=emailDeliveryMode(),updated_at=new Date().toISOString();
 if(isDemo())return {...localEmailStatus([],query),mode,updated_at};
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Database is not configured');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:AbortSignal.timeout(10000)})}});
 const scope=(request:any)=>{if(query.status!=='all')request=request.eq('status',query.status);if(query.quote)request=request.eq('quote_id',query.quote);return request;};
 const countResult=await scope(client.from('email_outbox').select('id',{count:'exact',head:true}));
 if(countResult.error||countResult.count===null)throw new Error('Email status could not be loaded.');
 const total:number=countResult.count,pages=Math.max(1,Math.ceil(total/emailPageSize)),page=Math.min(query.page,pages);
 const fields='id,quote_id,quote_revision,status,attempts,next_attempt_at,lease_until,last_result,created_at,sent_at';
 const result=total?await scope(client.from('email_outbox').select(fields)).order('created_at',{ascending:false}).order('id',{ascending:false}).range((page-1)*emailPageSize,page*emailPageSize-1):{data:[],error:null};
 if(result.error)throw new Error('Email status could not be loaded.');
 return {rows:(result.data as EmailStatusRow[]).map(emailStatusRow),total,pages,page,mode,updated_at};
}

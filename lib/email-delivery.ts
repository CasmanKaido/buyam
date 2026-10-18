export type MailJob={id:string;recipient:string;subject:string;body:string;sender:string;lease_token:string};
export type MailOutcome='sent'|'retry'|'failed';
type Store={claim:(sender:string)=>Promise<MailJob[]>;settle:(job:MailJob,outcome:MailOutcome,code:string)=>Promise<unknown>};
type Configuration={enabled:boolean;key?:string;sender?:string};
// No implicit sends from approval handlers. This worker must be explicitly
// enabled and invoked; tests use an isolated fake transport/store.
export async function deliverMailBatch(config:Configuration,store:Store,send:typeof fetch=fetch){
  if(!config.enabled)return {paused:true,processed:0};
  if(!config.key||!config.sender)throw new Error('Email delivery is not configured');
  let processed=0;
  for(const job of await store.claim(config.sender)){
    let outcome:MailOutcome='retry',code='network';
    try{
      const res=await send('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${config.key}`,'Content-Type':'application/json','Idempotency-Key':job.id},body:JSON.stringify({from:job.sender,to:job.recipient,subject:job.subject,text:job.body})});
      if(res.ok){const data=await res.json();if(typeof data.id==='string'&&data.id.length){outcome='sent';code='accepted';}else code='invalid_response';}
      else{code=`http_${res.status}`;outcome=res.status===429||res.status>=500?'retry':'failed';}
    }catch{/* Provider bodies/errors can contain customer data; persist only a classification. */}
    // Do not catch a persistence failure: the lease must expire and be reclaimed
    // using the same provider idempotency key and frozen sender/payload.
    await store.settle(job,outcome,code);processed++;
  }
  return {paused:false,processed};
}

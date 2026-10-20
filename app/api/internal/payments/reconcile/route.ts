import {isDemo} from '../../../../../lib/demo-config';
import {cronAuthorized} from '../../../../../lib/payment-reconciliation';
import {recoverPayments} from '../../../../../lib/payment-recovery-store';
export const runtime='nodejs';
export const maxDuration=180;
export async function GET(req:Request){
 if(isDemo())return new Response(null,{status:404});
 if(!cronAuthorized(req.headers.get('authorization'),process.env.CRON_SECRET))return new Response(null,{status:401});
 try{return Response.json(await recoverPayments(),{headers:{'Cache-Control':'no-store'}})}
 catch{return Response.json({error:'Payment recovery could not complete. The next scheduled run can recover unfinished work.'},{status:503,headers:{'Cache-Control':'no-store'}})}
}

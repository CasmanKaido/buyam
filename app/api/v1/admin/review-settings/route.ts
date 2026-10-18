import { checkOrigin, requireStaff, requireOwner } from '../../../../../lib/auth';
import { withWorkflowStore } from '../../../../../lib/workflow-store';
import { defaultReviewMinutes, validateReviewSettings } from '../../../../../lib/quote-review';
import { failure } from '../../../../../lib/server';
export async function GET(req:Request){

 try{await requireStaff(req);return Response.json(await withWorkflowStore({settings:true},data=>data.review_settings??{version:0,minutes:defaultReviewMinutes,updated_at:null}),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}
}
export async function POST(req:Request){

 try{
  checkOrigin(req);const actor=await requireOwner(req);const input=await req.json();
  const settings=await withWorkflowStore({settings:true,actorId:actor.id},data=>{const version=data.review_settings?.version??0;if(input.expectedVersion!==version)throw new Error('Review time changed. Refresh before saving.');const settings=validateReviewSettings(input,version+1,new Date().toISOString());data.review_settings=settings;return settings});
  return Response.json(settings,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}

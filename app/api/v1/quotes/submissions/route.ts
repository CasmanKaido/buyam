import {requireCustomer} from '../../../../../lib/auth';
import {findSubmission} from '../../../../../lib/quotes';
import {submissionId} from '../../../../../lib/submission';
import {failure} from '../../../../../lib/server';
export async function GET(req:Request){try{
 const user=await requireCustomer(req),id=submissionId(new URL(req.url).searchParams.get('request'));
 const saved=await findSubmission(user.id,id);
 return Response.json(saved??{error:'Submission not found'},{status:saved?200:404,headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e)}}

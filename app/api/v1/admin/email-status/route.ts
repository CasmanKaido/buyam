import {requireOwner} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {readEmailStatus} from '../../../../../lib/email-outbox';
import {emailStatusQuery} from '../../../../../lib/email-status';
export async function GET(req:Request){try{await requireOwner(req);return Response.json(await readEmailStatus(emailStatusQuery(new URL(req.url).searchParams)),{headers:{'Cache-Control':'no-store'}})}catch(error){return failure(error)}}

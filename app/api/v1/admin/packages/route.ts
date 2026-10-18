import {checkOrigin,requireStaff} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {limitedJSON} from '../../../../../lib/request-body';
import {quotePackageMatches,writeQuotePackage} from '../../../../../lib/package-library';
function quoteId(value:unknown){if(typeof value!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value))throw new Error('Invalid quotation');return value;}
export async function GET(req:Request){try{await requireStaff(req);return Response.json(await quotePackageMatches(quoteId(new URL(req.url).searchParams.get('quoteId'))),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}
export async function POST(req:Request){try{checkOrigin(req);const actor=await requireStaff(req),input=await limitedJSON(req,8000);quoteId(input.quoteId);return Response.json(await writeQuotePackage(actor.id,input),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}

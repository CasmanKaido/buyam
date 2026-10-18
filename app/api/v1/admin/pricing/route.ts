import {checkOrigin,requireOwner,requireStaff} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {limitedJSON} from '../../../../../lib/request-body';
import {readPricing,savePricing} from '../../../../../lib/pricing-store';
export async function GET(req:Request){try{await requireStaff(req);return Response.json(await readPricing(),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}
export async function POST(req:Request){try{checkOrigin(req);const actor=await requireOwner(req);return Response.json(await savePricing(actor.id,await limitedJSON(req,6000)),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}

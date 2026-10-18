import {requireStaff} from '../../../../../lib/auth';
import {fetchExchangeRate} from '../../../../../lib/exchange-rate';
import {failure} from '../../../../../lib/server';
export const runtime='nodejs';
export async function GET(req:Request){try{await requireStaff(req);return Response.json(await fetchExchangeRate(),{headers:{'Cache-Control':'no-store'}})}catch(error){return failure(error)}}

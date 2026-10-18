import { isDemo } from '../../../../../lib/demo-config';
import * as workflow from '../../orders/route';
export async function GET(req:Request){if(!isDemo())return Response.json({error:'Not found'},{status:404});return workflow.GET(req);}
export async function POST(req:Request){if(!isDemo())return Response.json({error:'Not found'},{status:404});return workflow.POST(req);}

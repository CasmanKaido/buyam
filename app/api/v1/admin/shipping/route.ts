import { checkOrigin, requireStaff, requireOwner } from '../../../../../lib/auth';
import { withWorkflowStore } from '../../../../../lib/workflow-store';
import { validateShippingSettings } from '../../../../../lib/shipping';
import { failure } from '../../../../../lib/server';
export async function GET(req:Request){try{await requireStaff(req);return Response.json(await withWorkflowStore({settings:true},data=>data.shipping_settings??null),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}
export async function POST(req:Request){try{checkOrigin(req);const actor=await requireOwner(req);const input=await req.json();const settings=await withWorkflowStore({settings:true,actorId:actor.id},data=>{const version=data.shipping_settings?.version??0;if(input.expectedVersion!==version)throw new Error('Settings changed. Refresh before saving.');data.shipping_settings=validateShippingSettings(input,version+1,new Date().toISOString());return data.shipping_settings});return Response.json(settings,{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}

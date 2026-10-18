import {checkOrigin,requireCustomer} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {limitedJSON} from '../../../../../lib/request-body';
import {validateCart} from '../../../../../lib/shopping-cart';
import {requireUsage} from '../../../../../lib/usage';
import {estimateCart} from '../../../../../lib/cart-estimate';
export async function POST(req:Request){try{checkOrigin(req);const actor=await requireCustomer(req),input=await limitedJSON(req,60000),items=validateCart(input.items);await requireUsage('import',actor.id);return Response.json(await estimateCart(items,actor.id),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}

import {browseRecords} from '../../../../lib/browse-records';
import {pageQuery} from '../../../../lib/record-page';
import {limitedJSON} from '../../../../lib/request-body';
import {submissionId} from '../../../../lib/submission';
import {validateDelivery,deliveryAddress} from '../../../../lib/delivery';
import {currentUser} from '../../../../lib/auth';
import { createRequest, customerQuotes } from '../../../../lib/quotes';
import { validateRequest } from '../../../../lib/domain';
import { hash, token, failure } from '../../../../lib/server';
import { checkOrigin, requireCustomer } from '../../../../lib/auth';
import { validateCart, cartSummary } from '../../../../lib/shopping-cart';

const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const user = await requireCustomer(req);
    const requestId=submissionId(req.headers.get('Idempotency-Key'));
    const body=await limitedJSON(req,64000);
    const delivery=validateDelivery(body.delivery);
    const items=body.items?validateCart(body.items).map(({price_receipt,...item})=>item):undefined;
    const input = {...validateRequest({ ...body,...(items?cartSummary(items):{}), email: user.email,address:deliveryAddress(delivery) }),delivery,...(items?{items}:{})};
    const secret = token();
    const q = await createRequest(input, user.id, hash(secret),requestId);
    if(q.conflict)return Response.json({error:'This submission was already saved with different details. Open the saved request or explicitly start a new request.',existing_id:q.id},{status:409,headers:{'Cache-Control':'no-store'}});
    // A replay uses verified account access; the original capability is never stored or reissued.
    return Response.json({id:q.id,status:q.status,replayed:q.replayed,...(!q.replayed?{token:secret}:{})},{status:q.replayed?200:201,headers:{'Cache-Control':'no-store'}});
  } catch (e) { return failure(e); }
}
export async function GET(req: Request) {
  try {
    const params=new URL(req.url).searchParams;const id=params.get('id');
    if(!id&&params.get('paged')==='true'){const actor=await requireCustomer(req);return Response.json(await browseRecords('quotes',actor.id,false,pageQuery(params)),{headers:{'Cache-Control':'no-store'}});}
    if (id && !validId.test(id)) throw new Error('Invalid quotation');
    const secret = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    const access = id && /^[a-f0-9]{64}$/.test(secret) ? { secret } : { customerId: (await requireCustomer(req)).id };
    const viewer='secret' in access?await currentUser():null;
    const rows = await customerQuotes(id, access,viewer?.email_confirmed_at?viewer.id:undefined);
    if (id && !rows.length) return Response.json({ error: 'Quotation not found' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    return Response.json(id ? rows[0] : rows, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return failure(e); }
}

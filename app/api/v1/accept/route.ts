import { acceptApproved } from '../../../../lib/quotes';
import { failure } from '../../../../lib/server';
import { checkOrigin, requireCustomer } from '../../../../lib/auth';
export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const { id, revision } = await req.json();
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid quotation');
    const secret = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
    const access = /^[a-f0-9]{64}$/.test(secret) ? { secret } : { customerId: (await requireCustomer(req)).id };
    const rows = await acceptApproved(id, access, revision);
    if (!rows.length) throw new Error('Quotation is expired, unavailable or already accepted');
    return Response.json({ status: 'accepted', message: 'Quotation accepted. Payments are not connected yet; do not send money.' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return failure(e); }
}

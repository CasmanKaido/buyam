import {requireStaff} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {readPaymentStatus} from '../../../../../lib/payment-status-store';
import {paymentStatusQuery} from '../../../../../lib/payment-status';
export async function GET(req:Request){try{await requireStaff(req);return Response.json(await readPaymentStatus(paymentStatusQuery(new URL(req.url).searchParams)),{headers:{'Cache-Control':'no-store'}})}catch(error){return failure(error)}}

import {checkOrigin,requireStaff} from '../../../../../lib/auth';
import {failure} from '../../../../../lib/server';
import {limitedJSON} from '../../../../../lib/request-body';
import {readPricing,resolvePricing} from '../../../../../lib/pricing-store';
import {staffQuote} from '../../../../../lib/quotes';
import {suggestQuotePricing} from '../../../../../lib/quote-pricing';

export async function POST(req:Request){
 try{
  checkOrigin(req);await requireStaff(req);
  const input=await limitedJSON(req,2000);
  if(typeof input.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.id))throw new Error('Choose a valid quotation.');
  const quote=await staffQuote(input.id);
  if(!quote||!['requested','approved','accepted'].includes(quote.status))throw new Error('This quotation cannot be priced. Refresh requests.');
  if(!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion!==quote.state_version)throw new Error('This record has changed. Refresh before continuing.');
  const rules=await readPricing();
  if(!rules)throw new Error('Pricing rules are not configured. Ask the owner to set Rates, or enter verified charges manually.');
  // Do not contact the external feed while the owner has paused pricing.
  const resolved=rules.enabled?await resolvePricing(rules):rules;
  return Response.json(suggestQuotePricing(input.product,resolved,new Date().toISOString()),{headers:{'Cache-Control':'no-store'}});
 }catch(error){return failure(error)}
}

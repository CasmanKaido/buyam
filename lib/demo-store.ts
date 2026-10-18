import type {PricingRules} from './estimate-pricing.ts';
import type {PackageProfile} from './package-profile.ts';
import {linkLifetimeMs} from './quote-access.ts';
import type {UsageCounter} from './usage-policy.ts';
import type {SubmissionRecord} from './submission.ts';
import type {Delivery} from './delivery.ts';
import type { ReviewSettings } from './quote-review.ts';
import type { ShippingSettings } from './shipping.ts';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { demoCustomer, demoStaff, isDemo } from './demo-config.ts';
import { totalNaira, type Breakdown } from './domain.ts';
import { createDemoOrder, type DemoOrder } from './order-workflow.ts';
import type { WorkflowQuote } from './quote-workflow.ts';
import type { StaffActivity } from './owner-overview.ts';
import type { CartItem } from './shopping-cart.ts';

export type QuoteRecord = WorkflowQuote & {
  id: string; order_id: string | null; created_at: string; customer_id: string | null; email: string;
  product: string; url: string; quantity: number; variation: string; address: string;
  access_expires_at?:string;links_revoked_at?:string|null;access_hash: string; continuation_hash: string | null; status: string;
  breakdown: Breakdown | null; fx: number | null; total_minor: number | null;
  approved_at: string | null; approved_by: string | null; expires_at: string | null;
  tracking: string | null; note: string | null;
  delivery?:Delivery;items?:CartItem[];review_started_at?:string;review_wait_seconds?:number;
};
export type DemoData = {pricing_rules?:PricingRules;pricing_history?:{actor:string;rules:PricingRules}[];package_profiles?:PackageProfile[];package_events?:{key:string;version:number;actor:string;action:string;at:string}[];usage_counters?:UsageCounter[];quote_submissions?:SubmissionRecord[]; review_settings?:ReviewSettings; shipping_settings?:ShippingSettings; staff_activity?:StaffActivity[]; inbox_reads?:Record<string,string[]>; version: 1 | 2 | 3; orders: DemoOrder[]; quotes: QuoteRecord[]; approvals: { quoteId: string; actorId: string; at: string }[] };
const now = (offset = 0) => new Date(Date.now() + offset).toISOString();
export function newDemoQuote(input: Pick<QuoteRecord, 'product' | 'url' | 'email' | 'quantity' | 'variation' | 'address' | 'customer_id' | 'access_hash'> & {items?:CartItem[];delivery?:Delivery}): QuoteRecord {
  return { ...input,access_expires_at:new Date(Date.now()+linkLifetimeMs).toISOString(),links_revoked_at:null, id: randomUUID(), order_id: null, created_at: now(), status: 'requested', continuation_hash: null, breakdown: null, fx: null, total_minor: null, approved_at: null, approved_by: null, expires_at: null, tracking: null, note: null, revision: 0, state_version: 0, revisions: [], conversation: [], accepted_revision: null, accepted_at: null, change_reason: null };
}
function seed(): DemoData {
  const products = ['Wireless headphones', 'Everyday trainers', 'Portable SSD · 1 TB'];
  const quotes = products.map((product, index) => {
    const q = newDemoQuote({ product, url: 'https://www.amazon.com/', email: demoCustomer.email, quantity: 1, variation: ['Black', 'UK 9 · White', 'Silver'][index], address: '14 Sample Road, Lekki, Lagos (demo address)', customer_id: demoCustomer.id, access_hash: createHash('sha256').update(randomBytes(32)).digest('hex') });
    q.created_at = now(-(index + 1) * 7 * 60000);
    q.note = 'Sample request for exploring BuyAm. Prices and delivery details are illustrative.';
    if (index > 0) {
      q.status = index === 1 ? 'approved' : 'accepted';
      q.breakdown = { product: index === 1 ? 85 : 129, usDelivery: 5, international: 22, customs: 12, localDelivery: 5, service: 15 };
      q.fx = 1600; q.total_minor = totalNaira(q.breakdown, q.fx);
      q.approved_at = now(-5 * 60000); q.expires_at = now(24 * 60 * 60000); q.approved_by = demoStaff.id;
    }
    return q;
  });
  quotes.forEach(upgradeQuote);
  return { pricing_rules:undefined,pricing_history:[],package_profiles:[],package_events:[],usage_counters:[], quote_submissions:[], staff_activity:[], inbox_reads:{}, version: 3, quotes, orders: [], approvals: [] };
}
function upgradeQuote(q: QuoteRecord) {
  q.access_expires_at??=new Date(Date.parse(q.created_at)+linkLifetimeMs).toISOString();q.links_revoked_at??=null;
  q.order_id ??= null; q.revision ??= 0; q.state_version ??= 0; q.revisions ??= []; q.conversation ??= [];
  q.accepted_revision ??= null; q.accepted_at ??= null; q.change_reason ??= null;
  if (!q.revisions.length && q.breakdown && q.fx && q.total_minor && q.approved_at && q.expires_at) {
    q.revision = 1;
    q.revisions.push({ revision: 1, breakdown: structuredClone(q.breakdown), fx: q.fx, total_minor: q.total_minor, approved_at: q.approved_at, expires_at: q.expires_at, reason: 'First approved quotation', accepted_at: q.status === 'accepted' ? q.approved_at : null, superseded_at: null });
    if (q.status === 'accepted') { q.accepted_revision = 1; q.accepted_at = q.approved_at; }
  }
}
// Local development has a single server process. Synchronous transactions contain
// no awaits, so competing requests cannot interleave a read/modify/write cycle.
export function withDemoStore<T>(operation: (data: DemoData) => T): T {
  if (!isDemo()) throw new Error('Demo mode is unavailable');
  const file = resolve(process.env.BUYAM_DEMO_FILE || '.buyam/demo.json');
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : null;
  const data: DemoData = previous ? JSON.parse(previous) : seed();
  if (![1,2,3].includes(data.version) || !Array.isArray(data.quotes)) throw new Error('Reset the demo data to continue');
  data.quotes.forEach(upgradeQuote); data.orders ??= [];
  for(const q of data.quotes){
    if(q.status==='accepted'&&!q.order_id){
      const id=randomUUID();
      const sample=q.product==='Portable SSD · 1 TB'&&Boolean(q.note?.startsWith('Sample request'));
      const order=createDemoOrder(q,id,q.accepted_at!,sample);
      data.orders.push(order);q.order_id=id;
    }
  }
  data.version = 3;
  const result = operation(data);
  const serialized = JSON.stringify(data, null, 2);
  // Polling is read-only: avoid file watcher reloads that discard checkout edits.
  if (serialized === previous) return structuredClone(result);
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, serialized, { mode: 0o600 });
  renameSync(temp, file);
  return structuredClone(result);
}
export function resetDemoStore() {
  return withDemoStore(data => { Object.assign(data, seed()); });
}

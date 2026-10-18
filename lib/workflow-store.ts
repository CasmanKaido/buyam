import { isDemo } from './demo-config';
import { withDemoStore, type DemoData, type QuoteRecord } from './demo-store';
import type { DemoOrder } from './order-workflow';
import { db } from './server';
import { quotationMail } from './quotation-mail';

// All callers authorize their actor first. Scopes bound what a transaction can
// load; customer pages never load another customer's records or staff activity.
type Scope = ({ quoteId: string } | { orderId: string } | { customerId: string } | { staff: true } | { settings: true }) & { actorId?: string;linkHash?:string; notificationSecret?:string };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function id(value: string) { if (!uuid.test(value)) throw new Error('Invalid record'); return value; }
type SettingsRow = { version: number; shipping: DemoData['shipping_settings'] | null; review: DemoData['review_settings'] | null };
type ReadRow = { customer_id: string; version: number; ids: string[] };

export async function withWorkflowStore<T>(scope: Scope, operation: (data: DemoData) => T): Promise<T> {
  if (isDemo()) return withDemoStore(operation);
  const [settings]: SettingsRow[] = await db('workflow_settings?id=eq.true&select=version,shipping,review');
  if (!settings) throw new Error('Shopping database is not configured');
  let quotes: QuoteRecord[] = [], orders: DemoOrder[] = [], reads: ReadRow[] = [];
  const loadOrders = async (filter: string) => (await db(`orders?${filter}&select=document&order=created_at.desc&limit=100`)).map((row: { document: DemoOrder }) => row.document);
  if ('quoteId' in scope) {
    quotes = await db(`quotes?id=eq.${id(scope.quoteId)}&select=*`);
    orders = await loadOrders(`quote_id=eq.${scope.quoteId}`);
  } else if ('orderId' in scope) {
    orders = await loadOrders(`id=eq.${id(scope.orderId)}`);
    if (orders[0]) quotes = await db(`quotes?id=eq.${id(orders[0].quote_id)}&select=*`);
  } else if ('customerId' in scope || 'staff' in scope) {
    const filter = 'customerId' in scope ? `customer_id=eq.${id(scope.customerId)}&` : '';
    [quotes, orders] = await Promise.all([
      db(`quotes?${filter}select=*&order=created_at.desc&limit=100`), loadOrders(filter),
    ]);
    if ('customerId' in scope) reads = await db(`inbox_reads?customer_id=eq.${scope.customerId}&select=*`);
  }
  const data: DemoData = { version: 3, quotes, orders, approvals: [],
    shipping_settings: settings.shipping ?? undefined, review_settings: settings.review ?? undefined,
    staff_activity: 'staff' in scope ? await db('staff_activity?select=*&order=at.desc&limit=1000') : [],
    inbox_reads: Object.fromEntries(reads.map(row => [row.customer_id, row.ids])),
  };
  const before = structuredClone(data);
  const result = operation(data);
  const changes = <R extends { id: string }>(old: R[], next: R[], version: (row: R) => number) => next
    .filter(row => JSON.stringify(row) !== JSON.stringify(old.find(previous => previous.id === row.id)))
    .map(row => ({ expected: old.some(previous => previous.id === row.id) ? version(old.find(previous => previous.id === row.id)!) : null, record: row }));
  const quoteChanges = changes(before.quotes, data.quotes, row => row.state_version);
  const orderChanges = changes(before.orders, data.orders, row => row.version);
  const activity = data.staff_activity!.filter(row => !before.staff_activity!.some(previous => previous.id === row.id));
  const settingsChanged = JSON.stringify([before.shipping_settings, before.review_settings]) !== JSON.stringify([data.shipping_settings, data.review_settings]);
  const readChanges = Object.entries(data.inbox_reads ?? {}).filter(([customer, ids]) => JSON.stringify(ids) !== JSON.stringify(before.inbox_reads?.[customer]))
    .map(([customer_id, ids]) => ({ customer_id, ids, expected: reads.find(row => row.customer_id === customer_id)?.version ?? null }));
  if (quoteChanges.length || orderChanges.length || activity.length || settingsChanged || readChanges.length) {
    await db('rpc/commit_workflow', { method: 'POST', body: JSON.stringify({
      expected_settings: settings.version, quote_changes: quoteChanges.map(change=>({...change,...(scope.notificationSecret?{notification:quotationMail(change.record,scope.notificationSecret,process.env.APP_ORIGIN!)}:{}),...(scope.linkHash?{link_hash:scope.linkHash}:{})})), order_changes: orderChanges,
      settings_change: settingsChanged ? { shipping: data.shipping_settings ?? null, review: data.review_settings ?? null } : null,
      activities: activity, read_changes: readChanges, actor_id: scope.actorId ?? null,
    }) });
  }
  return result;
}

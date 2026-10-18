import type { ShippingSnapshot } from './shipping.ts';
import { totalNaira, type Breakdown } from './domain.ts';

export type QuoteMessage = { id: string; role: 'staff' | 'customer'; text: string; created_at: string };
export type QuoteRejection = {reason:string;at:string};
export type QuoteRevision = {
  shipping?:ShippingSnapshot; revision: number; breakdown: Breakdown; fx: number; total_minor: number;
  approved_at: string; expires_at: string; reason: string;
  accepted_at: string | null; superseded_at: string | null;
};
export type WorkflowQuote = {
  shipping?:ShippingSnapshot; status: string; revision: number; state_version: number;
  revisions: QuoteRevision[]; conversation: QuoteMessage[];
  breakdown: Breakdown | null; fx: number | null; total_minor: number | null;
  approved_at: string | null; expires_at: string | null; approved_by: string | null;
  accepted_revision: number | null; accepted_at: string | null; change_reason: string | null;
  rejection?:QuoteRejection;
};
export function requireCurrent(q: WorkflowQuote, expected: unknown) {
  if (!Number.isInteger(expected) || expected !== q.state_version) throw new Error('This request has changed. Refresh it before continuing.');
}
export function messageText(value: unknown, label: string) {
  if (typeof value !== 'string' || value.trim().length < 5 || value.trim().length > 2000) throw new Error(`${label} must be between 5 and 2,000 characters.`);
  return value.trim();
}
export function clarify(q: WorkflowQuote, expected: unknown, text: unknown, id: string, at: string) {
  requireCurrent(q, expected);
  if (q.status !== 'requested') throw new Error('You can request details only while reviewing a pending request.');
  const message = messageText(text, 'Your question');
  q.conversation.push({ id, role: 'staff', text: message, created_at: at });
  q.status = 'needs_information'; q.state_version++;
}
export function reply(q: WorkflowQuote, expected: unknown, text: unknown, id: string, at: string) {
  requireCurrent(q, expected);
  if (q.status !== 'needs_information') throw new Error('This request is not waiting for a reply.');
  const message = messageText(text, 'Your reply');
  q.conversation.push({ id, role: 'customer', text: message, created_at: at });
  q.status = 'requested'; q.state_version++;
}
export function rejectQuote(q:WorkflowQuote,expected:unknown,reason:unknown,at:string) {
  requireCurrent(q,expected);
  if(!['requested','needs_information'].includes(q.status))throw new Error('Only a request awaiting review or customer details can be declined.');
  const explanation=messageText(reason,'Customer-facing reason');
  q.rejection={reason:explanation,at};q.status='rejected';q.state_version++;
}
export function publishRevision(q: WorkflowQuote, expected: unknown, input: { breakdown: Breakdown; fx: number; reason?: unknown;shipping?:ShippingSnapshot }, actorId: string, at: string, revising: boolean) {
  requireCurrent(q, expected);
  if (revising ? !['approved','accepted'].includes(q.status) : q.status !== 'requested') throw new Error(revising ? 'Only an approved or accepted quotation can be revised.' : 'Only a pending request can be approved.');
  const total = totalNaira(input.breakdown, input.fx);
  const reason = revising ? messageText(input.reason, 'Reason for the change') : 'First approved quotation';
  const expires = new Date(Date.parse(at) + 24 * 60 * 60 * 1000).toISOString();
  const previous = q.revisions.at(-1);
  if (previous) previous.superseded_at = at;
  const next: QuoteRevision = { shipping:input.shipping?structuredClone(input.shipping):undefined, revision: q.revision + 1, breakdown: structuredClone(input.breakdown), fx: input.fx, total_minor: total, approved_at: at, expires_at: expires, reason, accepted_at: null, superseded_at: null };
  q.revisions.push(next);
  Object.assign(q, { shipping:next.shipping, status: 'approved', revision: next.revision, breakdown: structuredClone(next.breakdown), fx: next.fx, total_minor: next.total_minor, approved_at: at, expires_at: expires, approved_by: actorId, accepted_revision: null, accepted_at: null, change_reason: reason, state_version: q.state_version + 1 });
}
export function acceptRevision(q: WorkflowQuote, expectedRevision: unknown, at: string) {
  if (expectedRevision !== q.revision) throw new Error('The price has changed. Refresh and review the latest quotation before accepting.');
  if (q.status !== 'approved' || !q.expires_at || Date.parse(q.expires_at) <= Date.parse(at)) throw new Error('Quotation is expired, unavailable or already accepted');
  const snapshot = q.revisions.find(row => row.revision === q.revision);
  if (!snapshot) throw new Error('Quotation history is unavailable. Refresh before accepting.');
  snapshot.accepted_at = at;
  q.status = 'accepted'; q.accepted_revision = q.revision; q.accepted_at = at; q.state_version++;
}

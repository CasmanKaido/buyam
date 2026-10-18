import {randomUUID} from 'node:crypto';
import {cancellationAction,updateDemoOrder,type DemoOrder} from './order-workflow.ts';
export type TestOrder=DemoOrder&{test_run:{source_order_id:string;payment_reference:string}};
export function recordTestOperation(order:TestOrder,input:Parameters<typeof updateDemoOrder>[1]&{reason?:unknown},at:string,id=randomUUID()){
 if(!order.test_run||!order.sample_paid||order.payment!=='demo_verified')throw new Error('Only a verified test order can use test operations.');
 // Apply changes on a copy: validation failures never partially mutate records.
 const next=structuredClone(order);
 if(['request_cancellation','approve_cancellation','reject_cancellation','simulate_refund'].includes(String(input.action)))cancellationAction(next,input,id,at);
 else updateDemoOrder(next,input,id,at);
 return next;
}

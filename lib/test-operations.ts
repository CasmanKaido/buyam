import {db} from './server';
import {customerOrder} from './order-workflow';
import type {TestOrder} from './test-order-domain';
export {recordTestOperation} from './test-order-domain';
export function testOrderId(value:unknown){if(typeof value!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value))throw new Error('Invalid test order');return value;}
export async function loadTestOrders(customer:string|null,id?:string){
 const rows:{document:TestOrder}[]=await db(`test_order_runs?${id?`id=eq.${testOrderId(id)}&`:''}${customer?`customer_id=eq.${testOrderId(customer)}&`:''}select=document&order=created_at.desc&limit=100`);
 return rows.map(row=>customer?customerOrder(row.document) as TestOrder:row.document);
}

import { notFound, redirect } from 'next/navigation';
import { isDemo } from '../../../lib/demo-config';
import { currentUser, requireCustomer } from '../../../lib/auth';
import { withWorkflowStore } from '../../../lib/workflow-store';
import { customerOrder } from '../../../lib/order-workflow';
import OrderDetail from './detail';
export default async function OrderPage({params}:{params:Promise<{id:string}>}) {
 const identity=await currentUser();if(!identity?.email_confirmed_at)redirect('/login?next=/account');
 const user=await requireCustomer(),{id}=await params;
 const order=await withWorkflowStore({orderId:id},data=>data.orders.find(row=>row.id===id&&row.customer_id===user.id));
 if(!order)notFound();
 return <OrderDetail initial={customerOrder(order)} demo={isDemo()}/>;
}

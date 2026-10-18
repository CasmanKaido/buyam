import {notFound,redirect} from 'next/navigation';
import {currentUser,requireCustomer} from '../../../lib/auth';
import {isDemo} from '../../../lib/demo-config';
import {loadTestOrders} from '../../../lib/test-operations';
import OrderDetail from '../../orders/[id]/detail';
export default async function TestOrder({params}:{params:Promise<{id:string}>}){
 if(isDemo())notFound();const identity=await currentUser();if(!identity?.email_confirmed_at)redirect('/login?next=/account');
 const actor=await requireCustomer(),{id}=await params;const [order]=await loadTestOrders(actor.id,id);if(!order)notFound();return <OrderDetail initial={order} sandbox/>;
}

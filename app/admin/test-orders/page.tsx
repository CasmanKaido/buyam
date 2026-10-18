import {notFound,redirect} from 'next/navigation';
import {isDemo} from '../../../lib/demo-config';
import {currentUser,requireStaff} from '../../../lib/auth';
import OrderQueue from '../orders/queue';
export default async function TestOrders(){
 if(isDemo())return <section><h1>Test order operations</h1><p>This workspace uses real accounts and verified Paystack test receipts. The local demo has its own sample order controls.</p><a href="/admin/orders">Open demo orders</a></section>;
 const user=await currentUser();if(!user?.email_confirmed_at)redirect('/login?next=/admin/test-orders');try{await requireStaff()}catch{notFound()}
 return <OrderQueue sandbox/>;
}

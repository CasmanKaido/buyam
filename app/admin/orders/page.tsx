import { notFound, redirect } from 'next/navigation';
import { isDemo } from '../../../lib/demo-config';
import { currentUser, requireStaff } from '../../../lib/auth';
import { orderQueues, type OrderQueueName } from '../../../lib/staff-queues';
import OrderQueue from './queue';
export default async function Orders({searchParams}:{searchParams:Promise<{queue?:string;search?:string}>}) {
 const user=await currentUser();if(!user?.email_confirmed_at)redirect('/login?next=/admin/orders');try{await requireStaff()}catch{notFound()};const {queue,search}=await searchParams;return <OrderQueue demo={isDemo()} initialQueue={orderQueues.includes(queue as OrderQueueName)?queue as OrderQueueName:'all'} initialSearch={typeof search==='string'?search.slice(0,300):''}/>;
}

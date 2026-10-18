import { isDemo } from '../../../lib/demo-config';
import { notFound, redirect } from 'next/navigation';
import { currentUser, requireCustomer } from '../../../lib/auth';
import { withWorkflowStore } from '../../../lib/workflow-store';
import { customerInbox } from '../../../lib/customer-inbox';
import Inbox from './inbox';
export default async function Updates(){
 const identity=await currentUser();if(!identity?.email_confirmed_at)redirect('/login?next=/account/updates');
 const user=await requireCustomer();
 return <Inbox demo={isDemo()} initial={await withWorkflowStore({customerId:user.id},data=>customerInbox(data,user.id))}/>;
}

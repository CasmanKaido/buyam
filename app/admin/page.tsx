import { isDemo } from '../../lib/demo-config';
import { redirect } from 'next/navigation';
import { currentUser, requireStaff, requireOwner } from '../../lib/auth';
import StaffQueue from './queue';
export default async function Admin({searchParams}:{searchParams:Promise<{view?:string}>}) {
  const {view}=await searchParams;
  const user = await currentUser();
  if (!user?.email_confirmed_at) redirect('/login?next=/admin');
  try { await requireStaff(); }
  catch (error) {
    const forbidden = error instanceof Error && error.message === 'Forbidden';
    return <section className="card"><h1>{forbidden ? 'Staff access required.' : 'Workspace unavailable.'}</h1><p>{forbidden ? 'Your account does not have a staff role. Ask the owner to grant access to your verified account.' : 'We could not verify staff access. Please try again once the database connection is ready.'}</p><a href="/account">Return to your account</a></section>;
  }
  let canManageRates=false;try{await requireOwner();canManageRates=true}catch{}
  return <StaffQueue demo={isDemo()} canManageRates={canManageRates} initialWorkspace={view==='rates'?'rates':'requests'}/>;
}

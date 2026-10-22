import { DashboardShell } from '../components/dashboard-shell';
import { isDemo } from '../../lib/demo-config';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/server';
export default async function AccountLayout({children}:{children:React.ReactNode}) {
 let adminHref:string|undefined;
 if(!isDemo())try{
  const user=await currentUser();
  if(user?.email_confirmed_at){
   const roles=await db(`staff_roles?user_id=eq.${user.id}&select=role`);
   if(roles.some((row:{role:string})=>row.role==='owner'))adminHref='/admin/overview';
   else if(roles.some((row:{role:string})=>row.role==='staff'))adminHref='/admin';
  }
 }catch{ /* Keep shopping available when workspace access cannot be verified. */ }
 return <DashboardShell role="customer" demo={isDemo()} adminHref={adminHref}>{children}</DashboardShell>;
}

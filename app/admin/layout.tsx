import { DashboardShell } from '../components/dashboard-shell';
import { requireOwner } from '../../lib/auth';
import { isDemo } from '../../lib/demo-config';
export default async function AdminLayout({children}:{children:React.ReactNode}) {
 let owner=false;try{await requireOwner();owner=true}catch{}
 return <DashboardShell role="staff" demo={isDemo()} owner={owner}>{children}</DashboardShell>;
}

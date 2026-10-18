import { DashboardShell } from '../components/dashboard-shell';
import { isDemo } from '../../lib/demo-config';
export default function AccountLayout({children}:{children:React.ReactNode}) {
 return <DashboardShell role="customer" demo={isDemo()}>{children}</DashboardShell>;
}

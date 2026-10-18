import { Suspense } from 'react';
import { DashboardNavigation } from './dashboard-navigation';
import { Icon } from './ui-icon';
export function DashboardShell({role,demo,owner=false,children}:{owner?:boolean;role:'customer'|'staff';demo:boolean;children:React.ReactNode}) {
 return <div className="dashboard-shell">
  <aside className="dashboard-sidebar"><div className="dashboard-brand-row"><a className="dashboard-brand" href="/" aria-label="BuyAm home"><Icon name="package" size={23}/>BUYAM</a>{demo&&<a className="mobile-workspace-switch" href={role==='staff'?'/account':'/admin'}>{role==='staff'?'Customer demo':'Staff demo'}</a>}</div>
   <Suspense fallback={<nav aria-label="Workspace navigation"><a href={role==='staff'?'/admin':'/account'}>Overview</a></nav>}><DashboardNavigation role={role} demo={demo} owner={owner||demo}/></Suspense>
   <div className="sidebar-bottom"><a href="/"><Icon name="bag"/>Go to shop</a>{demo&&<a href={role==='staff'?'/account':'/admin'}><Icon name="switch"/>{role==='staff'?'Customer demo':'Staff demo'}</a>}<p>{demo?'Demo workspace · No real payments':role==='staff'?'Staff workspace':'Your BuyAm account'}</p></div>
  </aside>
  <div className="dashboard-stage"><div className="dashboard-topbar"><span>{role==='staff'?'Operations workspace':'Customer workspace'}</span><div>{demo&&<a className="workspace-switch" href={role==='staff'?'/account':'/admin'}>{role==='staff'?'Customer demo':'Staff demo'}</a>}<a href={role==='staff'?'/admin':'/account?view=account'}><Icon name="user" size={18}/>{role==='staff'?'Staff access':'My account'}</a>{role==='customer'&&<a href="/account/updates" aria-label="View your updates"><Icon name="bell"/></a>}</div></div><div className="dashboard-content">{children}</div></div>
 </div>;
}

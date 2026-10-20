'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon, type IconName } from './ui-icon';
export function DashboardNavigation({role,owner=false}:{owner?:boolean;role:'customer'|'staff';demo:boolean}) {
 const path=usePathname(),query=useSearchParams(),view=query.get('view')??'overview';
 const customer:{href:string;label:string;icon:IconName;active:boolean}[]=[
  {href:'/account',label:'Overview',icon:'grid',active:path==='/account'&&!['quotes','orders','history','account'].includes(view)},
  {href:'/account?view=quotes',label:'My quotes',icon:'document',active:path==='/account'&&view==='quotes'},
   {href:'/account?view=orders',label:'My orders',icon:'package' as const,active:path==='/account'&&view==='orders'},
   {href:'/account/updates',label:'Updates',icon:'bell' as const,active:path==='/account/updates'},
   {href:'/account?view=history',label:'History',icon:'clock' as const,active:path==='/account'&&view==='history'},
  {href:'/account?view=account',label:'Account',icon:'user',active:path==='/account/password'||path==='/account'&&view==='account'},
 ];
 const staff:{href:string;label:string;icon:IconName;active:boolean}[]=[
  ...(owner?[{href:'/admin/overview',label:'Overview',icon:'grid' as const,active:path==='/admin/overview'&&!['costs','activity'].includes(view)&&!query.has('costs')}]:[]),
  {href:'/admin',label:'Quote requests',icon:'document',active:path==='/admin'&&view!=='rates'},
   {href:'/admin/orders',label:'Orders & delivery',icon:'package' as const,active:path==='/admin/orders'},
   {href:'/admin/payments',label:'Payments',icon:'document' as const,active:path==='/admin/payments'},
   {href:'/admin?view=rates',label:'Rates & timing',icon:'settings' as const,active:path==='/admin'&&view==='rates'},
   ...(owner?[{href:'/admin/overview?view=costs',label:'Cost review',icon:'chart' as const,active:path==='/admin/overview'&&view!=='activity'&&(view==='costs'||query.has('costs'))},
   {href:'/admin/overview?view=activity',label:'Staff activity',icon:'clock' as const,active:path==='/admin/overview'&&view==='activity'},
   {href:'/admin/email-status',label:'Email status',icon:'bell' as const,active:path==='/admin/email-status'}]:[]),
 ];
 return <nav className="dashboard-navigation" aria-label={role==='staff'?'Staff workspaces':'Your shopping sections'}>{(role==='staff'?staff:customer).map(item=><a key={item.href} href={item.href} aria-current={item.active?'page':undefined}><Icon name={item.icon}/><span>{item.label}</span></a>)}</nav>;
}

export function StaffNavigation({active,demo}:{active:'quotes'|'orders'|'overview';demo:boolean}) {
 return <nav className="staff-navigation" aria-label="Staff workspaces"><a href="/admin" aria-current={active==='quotes'?'page':undefined}>Quotation requests</a>{demo&&<><a href="/admin/orders" aria-current={active==='orders'?'page':undefined}>Orders & fulfilment</a><a href="/admin/overview" aria-current={active==='overview'?'page':undefined}>Owner overview</a></>}</nav>;
}

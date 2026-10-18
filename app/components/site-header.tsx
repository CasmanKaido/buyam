'use client';
import {Icon} from './ui-icon';
import {usePathname} from 'next/navigation';
export function SiteHeader({demo}:{demo:boolean}){
 const path=usePathname();
 if(path.startsWith('/account')||path.startsWith('/admin'))return null;
 return <header className="site-header">
  <a className="brand" href="/" aria-label="BuyAm home"><Icon name="package" size={25}/>BUYAM</a>
  <nav className="shop-navigation" aria-label="Main navigation"><a href="/" aria-current={path==='/'?'page':undefined}>Shop</a><a href="/account?view=quotes" aria-current={path.startsWith('/quote/')?'page':undefined}>Quotes</a><a href="/account?view=orders" aria-current={path.startsWith('/orders/')?'page':undefined}>Orders</a></nav>
  <div className="header-actions"><a className="header-account" href="/account"><Icon name="user" size={16}/>Account</a><a className="header-cart" href="/#shopping-cart" aria-label="Open shopping cart"><Icon name="bag" size={21}/></a></div>
 </header>;
}

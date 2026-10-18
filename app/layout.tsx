import {Icon} from './components/ui-icon';
import {SiteHeader} from './components/site-header';
import { isDemo } from '../lib/demo-config';
import { resetDemo } from './demo-actions';
import './styles.css';
import './dark-theme.css';
import './dashboard.css';
import './quote-workspace.css';
import './spend-theme.css';
import './delivery.css';
// Account-aware pages must never be prerendered with a build-time anonymous session.
export const dynamic = 'force-dynamic';
export const metadata={title:'BuyAm — Shop abroad, delivered to Nigeria',description:'Request and review your US shopping quotation.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><SiteHeader demo={isDemo()}/>{isDemo()&&<div className="demo-strip">Demo workspace · Payments and email are off</div>}<main>{children}</main><footer className="app-footer"><div className="footer-content"><div className="footer-top"><div className="footer-identity"><a className="footer-brand" href="/" aria-label="BuyAm home"><Icon name="package" size={20}/>BUYAM</a><p>US shopping, delivered to Nigeria.</p></div><nav aria-label="Footer navigation"><a href="/faq">FAQ</a><a href="/account?view=quotes">My quotes</a><a href="/account?view=orders">My orders</a><a href="/admin">Staff</a></nav></div>{isDemo()&&<details className="demo-tools"><summary>Demo tools</summary><p>Reset local sample requests and orders. This cannot be undone.</p><form action={resetDemo}><button className="text-button">Reset sample data</button></form></details>}</div></footer></body></html>}

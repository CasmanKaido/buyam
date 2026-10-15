import './styles.css';
export const metadata={title:'BuyAm — Shop abroad, delivered to Nigeria',description:'Request and review your US shopping quotation.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><header><a className="brand" href="/">buyam<span>↗</span></a><nav><a href="/">Request a quote</a><a href="/admin">Staff workspace</a></nav><small>Early access</small></header><main>{children}</main><footer>BuyAm · Shop abroad. Delivered to Nigeria.</footer></body></html>}

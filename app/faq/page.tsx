import {isDemo} from '../../lib/demo-config';
export default function FAQ(){return <div className="faq-page"><a className="quote-back" href="/">Back to shop</a><h1>Frequently asked questions</h1><div className="faq-list">
<article><h2>How do I shop with BuyAm?</h2><p>Paste an Amazon.com or eBay.com product link, check the item and options, then add it to your cart. Enter your Nigerian delivery address to request a quote.</p></article>
<article><h2>What if the product link cannot be read?</h2><p>Use “Other ways to add an item” below the link field to enter the details manually. The team checks the listing before preparing your quote.</p></article>
<article><h2>How is delivery priced?</h2><p>The team confirms package measurements and applies the configured rate per kilogram. Your quote shows the charged weight, shipping calculation and full delivered price in naira.</p></article>
<article><h2>How long does a quote take?</h2><p>Your request shows an estimate set by the team. It is an estimate, not a guarantee. You can leave and return to My quotes; the countdown does not restart when you refresh.</p></article>
<article><h2>Does accepting a quote pay for the item?</h2><p>No. Accepting confirms the current quote. Payment and purchasing are separate steps.{isDemo()?' This workspace uses sample checkout only. No real payment, purchase, shipping or email takes place.':' Payments are not connected yet. Do not send money.'}</p></article>
</div></div>}

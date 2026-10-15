export type Breakdown = { product: number; usDelivery: number; international: number; customs: number; localDelivery: number; service: number };
export function totalNaira(b: Breakdown, fx: number) {
  if (!Number.isFinite(fx) || fx <= 0) throw new Error('Exchange rate must be positive');
  const keys = ['product','usDelivery','international','customs','localDelivery','service'] as const;
  if (!b || Object.keys(b).length !== 6) throw new Error('All six charges are required');
  const values = keys.map(k => b[k]);
  if (values.length !== 6 || values.some(n => !Number.isFinite(n) || n < 0)) throw new Error('All six charges must be non-negative USD amounts');
  const total = Math.round(values.reduce((a,b) => a+b,0) * fx * 100);
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('Invalid total');
  return total;
}
export function validateRequest(v: Record<string, unknown>) {
  const url = new URL(String(v.url));
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || !(host === 'amazon.com' || host.endsWith('.amazon.com') || host === 'ebay.com' || host.endsWith('.ebay.com'))) throw new Error('For this first version, use an HTTPS Amazon.com or eBay.com link');
  const email = String(v.email || '').trim();
  const product = String(v.product || '').trim();
  const quantity = Number(v.quantity);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) throw new Error('Enter a valid email');
  if (!product || product.length>300 || !Number.isInteger(quantity) || quantity<1 || quantity>100) throw new Error('Enter a product name and quantity from 1 to 100');
  const address = String(v.address || '').trim();
  const variation = String(v.variation || '').trim();
  if (address.length<5 || address.length>1000 || variation.length>500) throw new Error('Check delivery address and variation');
  return { url:url.href,email,product,quantity,address,variation };
}

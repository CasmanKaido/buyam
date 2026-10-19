// Shared by the extension worker, content UI and tests. Listing data is untrusted.
export function listingURL(value) {
  const url = new URL(String(value));
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Use an Amazon.com or eBay.com product page.');
  const amazon = /^(www\.)?amazon\.com$/.test(url.hostname);
  const ebay = /^(www\.)?ebay\.com$/.test(url.hostname);
  const id = amazon ? url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:\/|$)/i)?.[1] : ebay ? url.pathname.match(/\/itm\/(?:[^/]+\/)?(\d{9,15})(?:\/|$)/)?.[1] : null;
  if (!id) throw new Error('Open a supported product page first.');
  const variants=url.searchParams.getAll('var');
  if(ebay&&variants.length&&(variants.length!==1||!/^\d{1,20}$/.test(variants[0])))throw new Error('Copy a valid link for the selected eBay option.');
  const variant = ebay && variants.length ? `?var=${variants[0]}` : '';
  return amazon ? `https://www.amazon.com/dp/${id.toUpperCase()}` : `https://www.ebay.com/itm/${id}${variant}`;
}
export function safeImage(value) {
  try { const url = new URL(String(value)); return url.protocol === 'https:' && !url.username && !url.password && !url.port && (url.hostname === 'm.media-amazon.com' || url.hostname.endsWith('.ssl-images-amazon.com') || url.hostname === 'i.ebayimg.com') ? url.href.slice(0,2048) : null; } catch { return null; }
}
export function cleanItem(value) {
  if (!value || typeof value.product !== 'string' || !value.product.trim() || value.product.length > 300 || typeof value.variation !== 'string' || value.variation.length > 500 || !Number.isInteger(value.quantity) || value.quantity < 1 || value.quantity > 100) throw new Error('Check the item name, options and quantity.');
  const price = Number.isSafeInteger(value.unit_price_minor) && value.unit_price_minor >= 0 && value.unit_price_minor <= 100000000 && /^[A-Z]{3}$/.test(value.currency) ? value.unit_price_minor : null;
  const item = { id: String(value.id || '').slice(0,80), url: listingURL(value.url), product: value.product.trim(), variation: value.variation.trim(), quantity: value.quantity, unit_price_minor: price, currency: price === null ? null : value.currency };
  const image = safeImage(value.image); if (image) item.image = image;
  if (value.measurements && typeof value.measurements === 'object') {
    const safe = x => typeof x === 'number' && Number.isFinite(x) && x > 0 && x <= 1000 ? x : null;
    const raw = value.measurements;
    const measurements = {weight_kg:safe(raw.weight_kg),length_cm:safe(raw.length_cm),width_cm:safe(raw.width_cm),height_cm:safe(raw.height_cm),basis:['package','product'].includes(raw.basis)?raw.basis:'unknown'};
    if ([measurements.weight_kg,measurements.length_cm,measurements.width_cm,measurements.height_cm].some(x => x !== null)) item.measurements = measurements;
  }
  return item;
}
export function cleanCart(value) {
  if (!Array.isArray(value) || value.length > 10) throw new Error('Your cart can contain up to 10 different items.');
  const items = value.map(cleanItem);
  if (items.reduce((n,item) => n + item.quantity,0) > 100) throw new Error('Your cart can contain up to 100 units.');
  return items;
}
export function addToCart(items, value, id) {
  const item = cleanItem({...value,id});
  const existing = items.find(row => row.url === item.url && row.variation === item.variation);
  return cleanCart(existing ? items.map(row => row.id === existing.id ? {...item,id:row.id,quantity:row.quantity+item.quantity} : row) : [...items,item]);
}
export function appOrigin(value) {
  const url = new URL(String(value));
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' || !(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('Enter an HTTPS BuyAm address, or a local development address.');
  return url.origin;
}
export function handoffURL(origin,items) {
  const cart = cleanCart(items); if (!cart.length) throw new Error('Add an item before continuing.');
  return `${appOrigin(origin)}/extension#${encodeURIComponent(JSON.stringify({version:1,items:cart}))}`;
}
export function displayMoney(amount,currency) {
  if (amount === null || !currency) return 'Price to confirm';
  try { return new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount/100); } catch { return 'Price to confirm'; }
}

// Keep the Add action tied to the listing snapshot shown in the panel.
export function listingReviewChange(previous,latest) {
  if(latest.url!==previous.url)return 'product';
  if(latest.variation!==previous.variation)return 'options';
  if(latest.unit_price_minor!==previous.unit_price_minor||latest.currency!==previous.currency)return 'price';
  return null;
}

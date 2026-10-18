import { validateProductURL } from './domain.ts';
export type IntakeStep = 'link' | 'product' | 'delivery';
export type IntakeDraft = { url: string; product: string; quantity: number; variation: string; step: IntakeStep };
export const emptyDraft: IntakeDraft = { url:'',product:'',quantity:1,variation:'',step:'link' };
export function restoreIntakeDraft(raw: string | null): IntakeDraft | null {
  if (!raw) return null;
  try {
    const value=JSON.parse(raw);
    if (!['link','product','delivery'].includes(value.step) || typeof value.url!=='string' || value.url.length>3000 || typeof value.product!=='string' || value.product.length>300 || typeof value.variation!=='string' || value.variation.length>500 || !Number.isInteger(value.quantity) || value.quantity<1 || value.quantity>100) return null;
    if (value.step!=='link') validateProductURL(value.url);
    if (value.step==='delivery'&&!value.product.trim()) return null;
    // Never restore addresses, account emails, access tokens or unknown fields.
    return {url:value.url,product:value.product,quantity:value.quantity,variation:value.variation,step:value.step};
  } catch { return null; }
}

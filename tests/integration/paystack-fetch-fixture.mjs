// Loaded only by the isolated HTTP suite, never by application code.
const originalFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
 if(url.hostname==='api.paystack.co')return originalFetch(`${process.env.BUYAM_TEST_PROVIDER_ORIGIN}/paystack${url.pathname}`,init);
 return originalFetch(input,init);
};

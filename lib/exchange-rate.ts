export type ExchangeRate={provider:'ExchangeRate-API';base:'USD';quote:'NGN';rate:number;updated_at:string;valid_until:string};
const hour=3600000;
export function parseExchangeRate(data:any,now=Date.now()):ExchangeRate{
 const updated=Number(data?.time_last_update_unix)*1000,next=Number(data?.time_next_update_unix)*1000,rate=data?.rates?.NGN;
 if(data?.result!=='success'||data?.base_code!=='USD'||data?.rates?.USD!==1||typeof rate!=='number'||!Number.isFinite(rate)||rate<0.01||rate>1000000||!Number.isSafeInteger(updated)||!Number.isSafeInteger(next)||updated>now||next<=updated||next-updated>27*hour||updated+36*hour<=now||next+hour<=now||(data.time_eol_unix&&Number(data.time_eol_unix)*1000<=now))throw new Error('The exchange-rate feed is unavailable or out of date. Try again later or use a verified manual rate.');
 return {provider:'ExchangeRate-API',base:'USD',quote:'NGN',rate,updated_at:new Date(updated).toISOString(),valid_until:new Date(Math.min(updated+36*hour,next+hour)).toISOString()};
}
export function markedUpRate(reference:ExchangeRate,addition:unknown,now=Date.now()){
 if(!Number.isFinite(now)||reference.provider!=='ExchangeRate-API'||reference.base!=='USD'||reference.quote!=='NGN'||!Number.isFinite(reference.rate)||reference.rate<=0||!Number.isFinite(Date.parse(reference.updated_at))||Date.parse(reference.updated_at)>now||!Number.isFinite(Date.parse(reference.valid_until))||Date.parse(reference.valid_until)<=now||typeof addition!=='number'||!Number.isFinite(addition)||addition<0||addition>100000||Math.abs(addition*100-Math.round(addition*100))>0.00001)throw new Error('Enter a valid extra NGN amount per USD and use a current reference rate.');
 // Round the published reference to kobo first, then add the owner's exact kobo amount.
 const effective=(Math.round(reference.rate*100)+Math.round(addition*100))/100;
 if(effective>1000000)throw new Error('The resulting exchange rate is too large.');
 return effective;
}
export async function fetchExchangeRate(fetcher:typeof fetch=fetch):Promise<ExchangeRate>{
 try{
  const response=await fetcher('https://open.er-api.com/v6/latest/USD',{next:{revalidate:3600},signal:AbortSignal.timeout(8000),redirect:'error'} as RequestInit);
  if(!response.ok)throw new Error('Feed unavailable');
  const text=await response.text();if(text.length>64000)throw new Error('Invalid feed');
  return parseExchangeRate(JSON.parse(text));
 }catch{throw new Error('The exchange-rate feed is unavailable or out of date. Try again later or use a verified manual rate.');}
}

export const nigeriaStates = ['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','Federal Capital Territory','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'] as const;
export type Delivery = {recipient_name:string;phone:string;state:typeof nigeriaStates[number];city:string;address_line:string;country:'NG'};
export type DeliveryDraft = {recipient_name:string;phone:string;state:string;city:string;address_line:string};
export const emptyDelivery:DeliveryDraft={recipient_name:'',phone:'',state:'',city:'',address_line:''};
function field(value:unknown,label:string,min:number,max:number){
 if(typeof value!=='string'||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw new Error(`Check ${label}.`);
 const normalized=value.replace(/\s+/g,' ').trim();
 if(normalized.length<min||normalized.length>max)throw new Error(`${label} must contain ${min}–${max} characters.`);
 return normalized;
}
export function nigerianPhone(value:unknown){
 const raw=field(value,'Phone number',10,30);
 if(!/^[+\d\s().-]+$/.test(raw)||/\+/.test(raw.slice(1)))throw new Error('Enter a Nigerian mobile number, such as 0801 234 5678.');
 const digits=raw.replace(/[\s().-]/g,'');
 const national=/^0[789]\d{9}$/.test(digits)?digits.slice(1):/^\+?234[789]\d{9}$/.test(digits)?digits.replace(/^\+?234/,''):null;
 if(!national)throw new Error('Enter a Nigerian mobile number, such as 0801 234 5678.');
 return `+234${national}`;
}
export function validateDelivery(value:unknown):Delivery{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Enter the recipient, phone number and complete delivery address.');
 const input=value as Record<string,unknown>;
 const recipient_name=field(input.recipient_name,'Recipient name',2,100);
 if(!/\p{L}/u.test(recipient_name))throw new Error('Enter the recipient’s name.');
 const phone=nigerianPhone(input.phone),rawState=field(input.state,'State',2,40);
 const state=nigeriaStates.find(state=>state.toLowerCase()===rawState.toLowerCase());
 if(!state)throw new Error('Choose a Nigerian state or the Federal Capital Territory.');
 const city=field(input.city,'City or town',2,100),address_line=field(input.address_line,'Street address',5,400);
 if(input.country!==undefined&&input.country!=='NG')throw new Error('Delivery is currently available in Nigeria only.');
 return {recipient_name,phone,state,city,address_line,country:'NG'};
}
export function deliveryAddress(delivery:Delivery){return `${delivery.address_line}, ${delivery.city}, ${delivery.state}, Nigeria`;}

import {packageIdentity,reusableMeasurements,packageLifetimeMs,type PackageProfile} from './package-profile';
import {withDemoStore} from './demo-store';
import {isDemo} from './demo-config';
import {db} from './server';
import {staffQuote} from './quotes';
export async function quotePackageMatches(quoteId:string){
 const q=await staffQuote(quoteId);if(!q)throw new Error('Quotation not found');
 const identities=(q.items??[]).map(item=>{try{return packageIdentity(item)}catch{return null}});
 const keys=identities.flatMap(item=>item?[item.key]:[]);
 const profiles:PackageProfile[]=isDemo()?withDemoStore(data=>data.package_profiles??[]):keys.length?await db(`product_packages?key=in.(${keys.join(',')})&select=*`):[];
 return identities.map(identity=>{const profile=profiles.find(row=>row.key===identity?.key);return {eligible:!!identity,profile:profile??null,reusable:!!reusableMeasurements(profile)};});
}
export async function writeQuotePackage(actor:string,input:any){
 if(!['save','deactivate'].includes(input.action)||!Number.isInteger(input.line)||input.line<0||input.line>9||!Number.isInteger(input.quoteVersion)||!(input.expectedVersion===null||Number.isInteger(input.expectedVersion)&&input.expectedVersion>0))throw new Error('Invalid package action');
 const q=await staffQuote(input.quoteId),item=q?.items?.[input.line];if(!q||!item)throw new Error('Quotation item not found');
 const identity=packageIdentity(item);
 const note=typeof input.note==='string'?input.note.trim():'';
 if(input.action==='save'&&(input.confirmed!==true||note.length<10||note.length>500))throw new Error('Confirm a standard package and explain the measurement source (10–500 characters).');
 if(!isDemo())return db('rpc/write_product_package',{method:'POST',body:JSON.stringify({actor,action:input.action,target_quote:q.id,line_index:input.line,expected_quote_version:input.quoteVersion,expected_package_version:input.expectedVersion,identity,note})});
 return withDemoStore(data=>{
  const current=data.quotes.find(row=>row.id===q.id);if(!current||current.state_version!==input.quoteVersion)throw new Error('This record has changed. Refresh before continuing.');
  const profiles=data.package_profiles??=[],previous=profiles.find(row=>row.key===identity.key);
  if((previous?.version??null)!==input.expectedVersion)throw new Error('This record has changed. Refresh before continuing.');
  const at=new Date().toISOString();
  let next:PackageProfile;
  if(input.action==='deactivate'){if(!previous)throw new Error('Saved package not found');next={...previous,version:previous.version+1,active:false};}
  else{
   const line=current.shipping?.lines[input.line];if(!['approved','accepted'].includes(current.status)||!line)throw new Error('Approve verified package measurements before saving for reuse.');
   next={...identity,weight_kg:line.weight_kg,length_cm:line.length_cm??null,width_cm:line.width_cm??null,height_cm:line.height_cm??null,version:(previous?.version??0)+1,active:true,verified_at:at,expires_at:new Date(Date.parse(at)+packageLifetimeMs).toISOString(),note,source_quote:q.id,source_revision:current.revision,source_line:input.line,verified_by:actor};
  }
  data.package_profiles=[...profiles.filter(row=>row.key!==identity.key),next];
  (data.package_events??=[]).push({key:next.key,version:next.version,actor,action:input.action,at});return next;
 });
}

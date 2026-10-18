import {createHash} from 'node:crypto';
export type SubmissionRecord={customer_id:string;request_id:string;request_hash:string;quote_id:string};
export type SubmissionResult={id:string;status:string;replayed:boolean;conflict?:boolean};
export function submissionId(value:unknown){if(typeof value!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value))throw new Error('A valid Idempotency-Key submission ID is required. Refresh and try again.');return value.toLowerCase();}
// Input is the normalized, server-validated request, never raw client fields.
export function submissionHash(value:unknown):string{
 function canonical(input:any):any {if(Array.isArray(input))return input.map(canonical);if(input&&typeof input==='object')return Object.fromEntries(Object.keys(input).filter(key=>input[key]!==undefined).sort().map(key=>[key,canonical(input[key])]));return input;}
 return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}
export function previousSubmission(records:SubmissionRecord[],customerId:string,requestId:string,requestHash:string){
 const previous=records.find(row=>row.customer_id===customerId&&row.request_id===requestId);
 return previous?{id:previous.quote_id,conflict:previous.request_hash!==requestHash}:null;
}

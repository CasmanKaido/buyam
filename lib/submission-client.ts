// Only a random attempt ID is persisted. No product/contact data or access tokens.
export const submissionStorageKey='buyam-pending-submission-v1';
export function restoreSubmission(value:string|null){return value&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)?value.toLowerCase():null;}
export function quoteDestination(data:{id:unknown;token?:unknown}){
 const id=restoreSubmission(typeof data.id==='string'?data.id:null);if(!id)throw new Error('The request confirmation could not be read. Please try again.');
 return `/quote/${id}${typeof data.token==='string'&&/^[a-f0-9]{64}$/.test(data.token)?`#${data.token}`:''}`;
}

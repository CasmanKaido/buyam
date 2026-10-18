export type ReviewSettings={version:number;minutes:number;updated_at:string};
export const defaultReviewMinutes=3;
export function validateReviewSettings(value:unknown,version:number,at:string):ReviewSettings {
 const minutes=(value as {minutes?:unknown})?.minutes;
 if(typeof minutes!=='number'||!Number.isInteger(minutes)||minutes<1||minutes>120)throw new Error('Set the estimated review time between 1 and 120 whole minutes.');
 return {version,minutes,updated_at:at};
}
export function reviewTiming(quote:{created_at:string;review_started_at?:string;review_wait_seconds?:number},now:number){
 const seconds=Number.isInteger(quote.review_wait_seconds)&&quote.review_wait_seconds!>=60&&quote.review_wait_seconds!<=7200?quote.review_wait_seconds!:defaultReviewMinutes*60;
 const started=Date.parse(quote.review_started_at??quote.created_at);
 if(!Number.isFinite(started)||!Number.isFinite(now))return {durationSeconds:seconds,remainingSeconds:null};
 return {durationSeconds:seconds,remainingSeconds:Math.max(0,Math.ceil((started+seconds*1000-now)/1000))};
}
export function reviewClock(seconds:number){return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}

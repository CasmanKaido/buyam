export type UsageAction='import'|'provider'|'quote';
export type UsageCounter={action:UsageAction;subject:string;period:number;started:number;used:number};
export type UsageDecision={allowed:boolean;retry_after:number};
export function providerDailyLimit(value:string|undefined){
 if(value===undefined||value==='')return 100;
 return /^\d+$/.test(value)&&Number(value)<=10000?Number(value):0;
}
export function usageRules(action:UsageAction,actor:string,daily=100){
 if(action==='provider')return [{subject:actor,period:86400,limit:30},{subject:'global',period:86400,limit:daily}];
 if(action==='quote')return [{subject:actor,period:600,limit:10},{subject:actor,period:86400,limit:30},{subject:'global',period:60,limit:100}];
 return [{subject:actor,period:60,limit:10},{subject:actor,period:86400,limit:60},{subject:'global',period:60,limit:100}];
}
// Synchronous demo transaction; production applies the same policy under a DB lock.
export function consumeLocalUsage(rows:UsageCounter[],action:UsageAction,actor:string,daily=100,now=Math.floor(Date.now()/1000)):UsageDecision{
 const rules=usageRules(action,actor,daily);let retry=0;
 for(const rule of rules){const started=Math.floor(now/rule.period)*rule.period;const row=rows.find(row=>row.action===action&&row.subject===rule.subject&&row.period===rule.period);
  if((row?.started===started?row.used:0)>=rule.limit)retry=Math.max(retry,started+rule.period-now);
 }
 if(retry)return {allowed:false,retry_after:Math.max(1,Math.ceil(retry))};
 for(let i=rows.length-1;i>=0;i--)if(rows[i].started+rows[i].period<now-172800)rows.splice(i,1);
 for(const rule of rules){const started=Math.floor(now/rule.period)*rule.period;let row=rows.find(row=>row.action===action&&row.subject===rule.subject&&row.period===rule.period);
  if(!row){row={action,subject:rule.subject,period:rule.period,started,used:0};rows.push(row)}
  if(row.started!==started){row.started=started;row.used=0}row.used++;
 }
 return {allowed:true,retry_after:0};
}
export class UsageLimitError extends Error{
 retryAfter:number;
 constructor(action:UsageAction,retryAfter:number){super(action==='import'?'You’ve reached the product lookup limit. Try again later or enter the item manually.':'You’ve reached the request limit. Your saved requests are still available in My quotes.');this.retryAfter=Math.max(1,Math.ceil(retryAfter));}
}

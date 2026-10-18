import {db} from './server';
import {isDemo} from './demo-config';
import {withDemoStore} from './demo-store';
import {consumeLocalUsage,type UsageAction,type UsageDecision,UsageLimitError} from './usage-policy';
export async function consumeUsage(action:UsageAction,actor:string,daily=100):Promise<UsageDecision>{
 if(isDemo())return withDemoStore(data=>consumeLocalUsage(data.usage_counters??=[],action,actor,daily));
 return db('rpc/consume_usage',{method:'POST',body:JSON.stringify({usage_action:action,actor,provider_daily:daily})});
}
export async function requireUsage(action:UsageAction,actor:string){
 const result=await consumeUsage(action,actor);if(!result.allowed)throw new UsageLimitError(action,result.retry_after);
}

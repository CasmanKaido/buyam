// Versioned quotes can return accepted requests to review. Ignore late reads
// that would regress either demo or Supabase state; retain legacy fallback.
export function pickQuoteResponse<T extends {id:string;status:string;state_version?:number}>(current:T|null,incoming:T):T {
 if(!current||current.id!==incoming.id)return incoming;
 if(typeof current.state_version==='number'&&typeof incoming.state_version==='number')return incoming.state_version>=current.state_version?incoming:current;
 const rank:Record<string,number>={requested:0,needs_information:0,approved:1,accepted:2,rejected:2};
 return (rank[incoming.status]??0)>=(rank[current.status]??0)?incoming:current;
}

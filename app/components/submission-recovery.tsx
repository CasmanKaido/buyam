export function SubmissionRecovery({id,error,startNew}:{id:string|null;error:string;startNew:()=>void}){
 if(!id)return error?<p className="error" role="alert">{error}</p>:null;
 return <section className="notice" aria-label="Saved request"><p>Your earlier request was saved. Open it before creating another request for the same items.</p><p><a href={`/quote/${id}`} onClick={startNew}>View saved request</a></p><button type="button" className="text-button" onClick={startNew}>Start a new request instead</button></section>;
}

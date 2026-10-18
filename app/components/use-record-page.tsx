'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {RecordPage} from '../../lib/record-page';
export function useRecordPage<T>(endpoint:string,filters:Record<string,string>){
 const key=JSON.stringify(filters),[selection,setSelection]=useState({key,page:1});
 const page=selection.key===key?selection.page:1,requestKey=endpoint+key+page;
 const current=useRef(requestKey);current.current=requestKey;
 const generation=useRef(0),controller=useRef<AbortController|null>(null);
 const [result,setResult]=useState<{key:string;data:RecordPage<T>}|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{
  const ticket=++generation.current;controller.current?.abort();const request=new AbortController();controller.current=request;setLoading(true);setError('');
  try{const response=await fetch(endpoint+'?'+new URLSearchParams({...JSON.parse(key),paged:'true',page:String(page)}),{cache:'no-store',signal:request.signal});const data=await response.json();if(!response.ok)throw new Error(data.error);if(ticket===generation.current&&current.current===requestKey)setResult({key:requestKey,data});}
  catch(e){if(ticket!==generation.current||current.current!==requestKey)return;setError(e instanceof Error?e.message:'Records could not be loaded. Try again.');throw e;}
  finally{if(ticket===generation.current&&current.current===requestKey)setLoading(false);}
 },[endpoint,key,page,requestKey]);
 const latest=useRef(load);latest.current=load;
 const refresh=useCallback(()=>latest.current(),[]);
 useEffect(()=>{const timer=setTimeout(()=>void load().catch(()=>{}),200);return()=>{clearTimeout(timer);generation.current++;controller.current?.abort();};},[load]);
 const data=result?.key===requestKey?result.data:null;
 return {rows:data?.rows??[],counts:data?.counts??{},page:data?.page??page,pages:data?.pages??1,total:data?.total??0,loading:loading||(!data&&!error),error,refresh,setPage:(page:number)=>setSelection({key,page})};
}

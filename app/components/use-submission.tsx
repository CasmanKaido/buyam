'use client';
import {useEffect,useRef,useState} from 'react';
import {quoteDestination,restoreSubmission,submissionStorageKey} from '../../lib/submission-client';
export function useSubmission(email:string|null){
 const attempt=useRef<string|null>(null),locked=useRef(false);
 const [checking,setChecking]=useState(true),[savedId,setSavedId]=useState<string|null>(null),[recoveryError,setRecoveryError]=useState('');
 function clear(){attempt.current=null;setSavedId(null);setRecoveryError('');try{sessionStorage.removeItem(submissionStorageKey)}catch{}}
 useEffect(()=>{
  let active=true;try{attempt.current=restoreSubmission(sessionStorage.getItem(submissionStorageKey));}catch{}
  if(!email||!attempt.current){setChecking(false);return;}
  setChecking(true);
  void fetch(`/api/v1/quotes/submissions?request=${attempt.current}`,{cache:'no-store'}).then(async response=>{
   const data=await response.json();if(!active)return;
   if(response.ok&&restoreSubmission(data.id))setSavedId(data.id);
   else if(response.status!==404)throw new Error('Could not check your previous request. Retry when connected.');
  }).catch(()=>{if(active)setRecoveryError('Could not check your previous request. Retry when connected; your submission ID is retained.');}).finally(()=>{if(active)setChecking(false)});
  return()=>{active=false;};
 },[email]);
 async function submit(body:unknown){
  if(locked.current||checking||savedId)return null;
  locked.current=true;
  try{
   attempt.current??=crypto.randomUUID();try{sessionStorage.setItem(submissionStorageKey,attempt.current)}catch{}
   const response=await fetch('/api/v1/quotes',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':attempt.current},body:JSON.stringify(body)});
   const data=await response.json();
   if(!response.ok){if(restoreSubmission(data.existing_id))setSavedId(data.existing_id);throw new Error(data.error||'Your request could not be saved. Please try again.');}
   const destination=quoteDestination(data);clear();return destination;
  }finally{locked.current=false;}
 }
 return {submit,checking,savedId,recoveryError,startNew:clear};
}

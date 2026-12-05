import {useCallback,useEffect,useRef,useState} from 'react';
import {PrivateApiError} from '../../auth/privateApi.ts';
import {driftApi,type DriftMessage} from './api.ts';

export function useDriftMessages(user:string,onExpired:()=>void){
 const [messages,setMessages]=useState<DriftMessage[]|null>(null);
 const [issue,setIssue]=useState(false);
 const stream=useRef<HTMLDivElement>(null);
 const latest=useRef<AbortController|null>(null),mutation=useRef<AbortController|null>(null);
 const autoScroll=useRef(true);
 const refresh=useCallback(async()=>{
  if(mutation.current)return;
  latest.current?.abort();
  const controller=new AbortController();latest.current=controller;
  try{
   const next=await driftApi.messages(user,controller.signal);
   if(!controller.signal.aborted){setMessages(next);setIssue(false);}
  }catch(e){
   if(!controller.signal.aborted){
    if(e instanceof PrivateApiError&&(e.status===401||e.status===404))onExpired();
    else setIssue(true);
   }
  }finally{if(latest.current===controller)latest.current=null;}
 },[user,onExpired]);
 useEffect(()=>{
  void refresh();
  const poll=window.setInterval(()=>{if(!document.hidden&&!latest.current)void refresh();},5000);
  return ()=>{clearInterval(poll);latest.current?.abort();mutation.current?.abort();};
 },[refresh]);
 useEffect(()=>{
  if(autoScroll.current&&stream.current)stream.current.scrollTop=stream.current.scrollHeight;
 },[messages]);
 const send=async(body:string,nonce:string)=>{
  if(mutation.current)return false;
  latest.current?.abort();latest.current=null;
  const controller=new AbortController();mutation.current=controller;
  try{
   const line=await driftApi.send(user,controller.signal,body,nonce);
   if(controller.signal.aborted)return false;
   autoScroll.current=true;
   setMessages(current=>[line,...(current??[]).filter(row=>row.id!==line.id)].slice(0,25));
   setIssue(false);return true;
  }catch(e){
   if(!controller.signal.aborted){
    if(e instanceof PrivateApiError&&(e.status===401||e.status===404))onExpired();
    else setIssue(true);
   }
   return false;
  }finally{if(mutation.current===controller)mutation.current=null;}
 };
 function rememberScroll(node:HTMLDivElement){
  autoScroll.current=node.scrollHeight-node.scrollTop-node.clientHeight<80;
 }
 return {messages,issue,stream,refresh,send,rememberScroll};
}

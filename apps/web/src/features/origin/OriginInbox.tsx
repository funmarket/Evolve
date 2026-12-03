import {useEffect,useRef,useState} from 'react';
import {PrivateApiError,privateApi} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {downloadReceipt,originApi} from './api.ts';
import {passportCopy,passportControls} from '../passport/copy.ts';
import {forgeCopy} from '../drafts/forgeCopy.ts';
import {originCopy} from './copy.ts';

export function OriginInbox({user,locale}:{user:string;locale:Locale}){
 const c=originCopy(locale), g=draftCopy(locale), p=passportCopy(locale),controls=passportControls(locale), actions=forgeCopy(locale);
 const [data,setData]=useState<Awaited<ReturnType<typeof originApi.inbox>>|null>(null);
 const [funding,setFunding]=useState(''),[note,setNote]=useState(''),[sent,setSent]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState(false);
 const op=useRef<AbortController|null>(null);
 useEffect(()=>{
  const initial=new AbortController();
  void originApi.inbox(user,initial.signal).then(x=>{if(!initial.signal.aborted)setData(x);})
   .catch(e=>{if(!initial.signal.aborted&&!(e instanceof PrivateApiError&&[404,503].includes(e.status)))setError(true);});
  return ()=>{initial.abort();op.current?.abort();};
 },[user]);
 async function run(action:(signal:AbortSignal)=>Promise<void>){
  if(op.current)return;
  const controller=new AbortController();op.current=controller;setBusy(true);setError(false);
  try{await action(controller.signal);}
  catch{if(!controller.signal.aborted)setError(true);}
  finally{if(!controller.signal.aborted){op.current=null;setBusy(false);}}
 }
 if(!data&&!error)return null;
 return <details className="forge-panel">
  <summary>{c.inbox}</summary>
  <p>{c.inboxNote}</p>
  {error&&<p role="alert">{g.fail}</p>}
  {data&&<><p>{c.accountRef}: <bdi>{data.accountRef}</bdi></p>
    <ul className="forge-versions">{data.items.map(s=><li key={s.id}>
     <p>{c[s.state]} · <time dateTime={s.changedAt}>{new Date(s.changedAt).toLocaleString(locale)}</time></p>
     <div className="forge-actions">
      {s.state==='offered'&&(['request','decline'] as const).map(action=><button key={action} type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
       await originApi.transition(s.id,user,action,signal);
       const updated=await originApi.inbox(user,signal);if(!signal.aborted)setData(updated);
      })}>{c[action]}</button>)}
      {s.state==='granted'&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
       const signed=await originApi.verify(s.id,user,signal);if(!signal.aborted)downloadReceipt(signed);
      })}>{c.verify}</button>}
     </div>
     {s.state==='granted'&&s.allowFunding&&!sent.includes(s.id)&&funding!==s.id&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>{setFunding(s.id);setNote('');}}>{p.funding}</button>}
     {s.state==='granted'&&s.allowFunding&&funding===s.id&&<form className="draft-form" onSubmit={e=>{e.preventDefault();void run(async signal=>{
      await privateApi('/api/v1/funding-inquiries',user,{signal,method:'POST',body:JSON.stringify({share:s.id,note})});
      if(!signal.aborted){setSent(previous=>[...previous,s.id]);setFunding('');setNote('');}
     });}}>
      <label>{p.note}<textarea dir="auto" required maxLength={800} rows={3} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <button type="submit" className="ui-pill" disabled={busy||!note.trim()}>{p.send}</button>
      <button type="button" className="ui-pill" onClick={()=>setFunding('')}>{actions.cancel}</button>
     </form>}
     {sent.includes(s.id)&&<p role="status">{controls.sentNote}</p>}
    </li>)}</ul></>}
 </details>;
}

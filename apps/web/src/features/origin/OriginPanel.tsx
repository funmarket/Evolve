import {useEffect,useRef,useState} from 'react';
import {PrivateApiError} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {downloadReceipt,originApi,uuid,type Action,type Receipt,type ShareState} from './api.ts';
import {originCopy,originFundingConsent} from './copy.ts';

export function OriginPanel({project,user,locale}:{project:string;user:string;locale:Locale}){
 const c=originCopy(locale), g=draftCopy(locale);
 const [enabled,setEnabled]=useState(false);
 const [receipts,setReceipts]=useState<Receipt[]>([]);
 const [shares,setShares]=useState<Awaited<ReturnType<typeof originApi.ownerShares>>>([]);
 const [selected,setSelected]=useState('');
 const [fingerprint,setFingerprint]=useState('');
 const [recipient,setRecipient]=useState('');
 const [allowFunding,setAllowFunding]=useState(false);
 const [next,setNext]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 const [events,setEvents]=useState<Record<string,{state:ShareState;at:string}[]>>({});
 const flow=useRef<AbortController|null>(null);
 const hashVersion=useRef(0);
 useEffect(()=>()=>{flow.current?.abort();hashVersion.current++;},[]);
 async function reload(signal:AbortSignal){
  const [data,grants]=await Promise.all([originApi.list(project,user,signal),originApi.ownerShares(project,user,signal)]);
  if(!signal.aborted){
   setEnabled(true);setReceipts(data.items);setNext(data.nextBefore);setShares(grants);
   setSelected(current=>data.items.some(x=>x.certificateId===current)?current:(data.items[0]?.certificateId??''));
  }
 }
 useEffect(()=>{
  const controller=new AbortController();
  void reload(controller.signal).catch(e=>{
   if(!controller.signal.aborted&&!(e instanceof PrivateApiError&&[404,503].includes(e.status)))setError(g.fail);
  });
  return ()=>controller.abort();
 },[project,user,g.fail]);

 async function run(action:(s:AbortSignal)=>Promise<void>){
  if(flow.current)return;
  const controller=new AbortController();flow.current=controller;setBusy(true);setError(null);
  try{await action(controller.signal);}
  catch(e){
   if(!controller.signal.aborted){
    if(e instanceof PrivateApiError&&e.status===409){await reload(controller.signal).catch(()=>undefined);setError(g.conflict);}
    else setError(g.fail);
   }
  }
  finally{if(!controller.signal.aborted){flow.current=null;setBusy(false);}}
 }
 async function localFile(file:File|undefined){
  if(!file)return;
  const attempt=++hashVersion.current;
  setFingerprint('');setError(null);
  try{
   if(file.size>16*1024*1024)throw new Error();
   const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
   if(attempt===hashVersion.current)setFingerprint(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''));
  }catch{if(attempt===hashVersion.current)setError(c.localError);}
 }
 if(!enabled&&!error)return null;
 return <section className="forge-panel">
  <h2>{c.title}</h2><p>{c.note}</p>
  {error&&<p role="alert">{error}</p>}
  {enabled&&<>
   <form className="draft-form" onSubmit={e=>{e.preventDefault();void run(async signal=>{
    await originApi.register(project,user,fingerprint.trim().toLowerCase(),receipts[0]?.version??0,signal);
    if(!signal.aborted){setFingerprint('');await reload(signal);}
   });}}>
    <label>{c.localFile}<input type="file" disabled={busy} onChange={e=>void localFile(e.target.files?.[0])}/></label>
    <label>{c.fingerprint}<input value={fingerprint} dir="ltr" maxLength={64} autoComplete="off" spellCheck={false}
     onChange={e=>{hashVersion.current++;setFingerprint(e.target.value);}}/></label>
    <button className="ui-pill" type="submit" disabled={busy||!/^[0-9a-f]{64}$/i.test(fingerprint.trim())}>{c.register}</button>
   </form>
   {receipts.length>0&&<ul className="forge-versions">{receipts.map(r=><li key={r.certificateId}>
     {c.version} {r.version} · <time dateTime={r.issuedAt}>{new Date(r.issuedAt).toLocaleString(locale)}</time>{' '}
     <button type="button" className="ui-pill" onClick={()=>downloadReceipt(r)}>{c.download}</button>
   </li>)}</ul>}
   {next!==null&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
    const data=await originApi.list(project,user,signal,next);
    if(!signal.aborted){setReceipts(previous=>[...previous,...data.items]);setNext(data.nextBefore);}
   })}>{g.more}</button>}
   {receipts.length>0&&<form className="draft-form" onSubmit={e=>{e.preventDefault();void run(async signal=>{
    await originApi.offer(project,user,selected,recipient.trim(),allowFunding,signal);
    if(!signal.aborted){setRecipient('');setAllowFunding(false);await reload(signal);}
   });}}>
    <label>{c.version}<select value={selected} onChange={e=>setSelected(e.target.value)}>
     {receipts.map(r=><option key={r.certificateId} value={r.certificateId}>{r.version}</option>)}
    </select></label>
    <label>{c.recipient}<input dir="ltr" maxLength={36} autoComplete="off" value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
    <label className="passport-check"><input type="checkbox" checked={allowFunding} onChange={e=>setAllowFunding(e.target.checked)}/>{originFundingConsent(locale)}</label>
    <button type="submit" className="ui-pill" disabled={busy||!selected||!uuid.test(recipient.trim())}>{c.offer}</button>
   </form>}
   {shares.length>0&&<ul className="forge-versions">{shares.map(s=><li key={s.id}>
    <p>{c[s.state]} · <bdi>{s.recipientAccountId}</bdi></p>
    <div className="forge-actions">
     {((s.state==='requested'?['grant','decline','revoke']:['granted','offered'].includes(s.state)?['revoke']:[]) as Action[]).map(action=>
      <button key={action} type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
       await originApi.transition(s.id,user,action,signal);await reload(signal);
       const history=await originApi.audit(s.id,user,signal);if(!signal.aborted)setEvents(previous=>({...previous,[s.id]:history}));
      })}>{c[action]}</button>)}
     <button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
      const history=await originApi.audit(s.id,user,signal);if(!signal.aborted)setEvents(previous=>({...previous,[s.id]:history}));
     })}>{c.audit}</button>
    </div>
    {events[s.id]&&<ol>{events[s.id].map((x,i)=><li key={i}>{c[x.state]} · <time dateTime={x.at}>{new Date(x.at).toLocaleString(locale)}</time></li>)}</ol>}
   </li>)}</ul>}
  </>}
 </section>;
}

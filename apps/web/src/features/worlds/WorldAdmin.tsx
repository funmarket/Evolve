import {useEffect,useState} from 'react';
import {KeyRound} from 'lucide-react';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {worldsApi,type Visibility,type Review} from './api.ts';
import {worldsCopy} from './copy.ts';
import {WorldStatus} from './WorldStatus.tsx';
import {useWorldsAction} from './useWorldsAction.ts';

export function WorldAdmin({user,locale,id,visibility}:{user:string;locale:Locale;id:string;visibility:Visibility}){
 const w=worldsCopy(locale),d=draftCopy(locale),{run,busy,error}=useWorldsAction();
 const [requests,setRequests]=useState<Review[]|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const [invite,setInvite]=useState<{code:string;expiresAt:string}|null>(null);
 function load(next:string|null=null){run(async signal=>{
  const r=await worldsApi.requests(user,signal,id,next);
  if(!signal.aborted){setRequests(p=>next?[...new Map([...(p??[]),...r.items].map(x=>[x.id,x])).values()]:r.items);setCursor(r.nextCursor);}
 },()=>{setRequests(null);setInvite(null);});}
 useEffect(()=>{load();},[user,id]);
 return <>
  {visibility==='private'&&<div className="daily-panel world-stack">
   <h2>{w.code}</h2><p>{w.inviteHint}</p>
   {invite&&<div className="world-actions"><bdi className="world-token" dir="ltr">{invite.code}</bdi>
    <time dateTime={invite.expiresAt}>{new Date(invite.expiresAt).toLocaleString(locale)}</time></div>}
   <div className="world-actions">
    <button type="button" className="ui-pill" data-tone="violet" disabled={busy} onClick={()=>run(async signal=>{const result=await worldsApi.invite(user,signal,id);if(!signal.aborted)setInvite(result);})}><KeyRound aria-hidden/>{w.invite}</button>
    <button type="button" className="ui-pill" data-tone="coral" disabled={busy} onClick={()=>run(async signal=>{await worldsApi.revokeInvite(user,signal,id);if(!signal.aborted)setInvite(null);})}>{w.revokeInvite}</button>
   </div>
  </div>}
  <div className="daily-panel world-stack">
   <h2>{w.manage}</h2><WorldStatus error={error} locale={locale}/>
   {busy&&<p role="status">{d.loading}</p>}{requests?.length===0&&<p>{w.empty}</p>}
   <ul className="world-list">{requests?.map(item=><li className="world-review" key={item.id}>
    <strong>{w[item.state]} · <bdi dir="ltr">{item.id.slice(0,8)}</bdi></strong>{item.note&&<p dir="auto">{item.note}</p>}
    <div className="world-actions">{(item.state==='pending'?(['approve','decline'] as const):(['revoke'] as const)).map(action=><button
     className="ui-pill" data-tone={action==='approve'?'mint':'coral'} type="button" key={action} disabled={busy} onClick={()=>run(async signal=>{
      const moved=await worldsApi.decide(user,signal,id,item.id,action);
      if(!signal.aborted)setRequests(prev=>prev?.flatMap(x=>x.id===moved.id?moved.state==='active'?[{...x,state:moved.state}]:[]:[x])??null);
     },()=>{setRequests(null);setInvite(null);})}>{w[action]}</button>)}</div>
   </li>)}</ul>
   <div className="world-actions"><button type="button" className="ui-pill" disabled={busy} onClick={()=>load()}>{w.refresh}</button>
   {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{d.more}</button>}</div>
  </div>
 </>;
}

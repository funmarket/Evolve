import {useEffect,useState} from 'react';
import {ArrowUpRight,Globe2,KeyRound,LockKeyhole,Plus} from 'lucide-react';
import {Link,useNavigate} from 'react-router-dom';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {worldId,worldsApi,type Application,type Visibility,type World} from './api.ts';
import {worldsCopy} from './copy.ts';
import {useWorldsAction} from './useWorldsAction.ts';

import {WorldStatus} from './WorldStatus.tsx';

export function WorldsDirectory({user,locale}:{user:string;locale:Locale}){
 const w=worldsCopy(locale),d=draftCopy(locale),navigate=useNavigate();
 const [view,setView]=useState<'mine'|'catalog'|'applications'>('mine'),[worlds,setWorlds]=useState<World[]|null>(null),[requests,setRequests]=useState<Application[]|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const [name,setName]=useState(''),[summary,setSummary]=useState(''),[visibility,setVisibility]=useState<Visibility>('private');
 const [code,setCode]=useState(''),[note,setNote]=useState('');
 const {run,busy,error}=useWorldsAction();
 function load(filter:typeof view,next:string|null=null){
  run(async signal=>{
   if(filter==='applications'){
    const r=await worldsApi.applications(user,signal,next);
    if(!signal.aborted){setRequests(p=>next?[...(p??[]),...r.items]:r.items);setCursor(r.nextCursor);}
   }else{
    const r=await worldsApi.list(user,signal,filter,next);
    if(!signal.aborted){setWorlds(p=>next?[...(p??[]),...r.items]:r.items);setCursor(r.nextCursor);}
   }
  },()=>{setWorlds(null);setRequests(null);setCursor(null);});
 }
 useEffect(()=>{load('mine');},[user]);
 function choose(next:typeof view){setView(next);setCursor(null);setWorlds(null);setRequests(null);load(next);}
 return <>
  <details className="daily-panel world-stack">
   <summary><Plus size={18} aria-hidden/>{w.create}</summary>
   <form className="world-stack" onSubmit={e=>{e.preventDefault();run(async signal=>{
    const created=await worldsApi.create(user,signal,{name,summary,visibility});if(!signal.aborted)navigate('/worlds/'+created.id);
   });}}>
    <label>{w.name}<input value={name} onChange={e=>setName(e.target.value)} dir="auto" required maxLength={80}/></label>
    <label>{w.summary}<textarea value={summary} onChange={e=>setSummary(e.target.value)} dir="auto" rows={2} maxLength={600}/></label>
    <select aria-label={w.public+' / '+w.private} value={visibility} onChange={e=>setVisibility(e.target.value==='public'?'public':'private')}>
     <option value="private">{w.private}</option><option value="public">{w.public}</option>
    </select><button type="submit" className="ui-pill ui-pill--primary" disabled={busy||!name.trim()}>{w.create}</button>
   </form>
  </details>
  <details className="daily-panel world-stack">
   <summary><KeyRound size={18} aria-hidden/>{w.code}</summary>
   <form className="world-stack" onSubmit={e=>{e.preventDefault();const value=code.trim();if(!worldId.test(value))return;
    run(async signal=>{
     await worldsApi.redeem(user,signal,value,note);
     const r=await worldsApi.applications(user,signal);
     if(!signal.aborted){setCode('');setNote('');setView('applications');setRequests(r.items);setCursor(r.nextCursor);}
    });
   }}>
    <label>{w.code}<input value={code} maxLength={36} dir="ltr" required onChange={e=>setCode(e.target.value)}/></label>
    <label>{w.note}<input value={note} maxLength={160} dir="auto" onChange={e=>setNote(e.target.value)}/></label>
    <button type="submit" className="ui-pill" data-tone="violet" disabled={busy||!worldId.test(code.trim())}>{w.apply}</button>
   </form>
  </details>
  <WorldStatus error={error} locale={locale}/>
  <div className="daily-panel world-stack">
   <div className="daily-switch">
    {([['mine',w.mine],['catalog',w.directory],['applications',w.myRequests]] as const).map(([k,n])=>
     <button key={k} type="button" aria-pressed={view===k} disabled={busy} onClick={()=>choose(k)}>{n}</button>)}
   </div>
   {busy&&<p role="status">{d.loading}</p>}
   {(view==='applications'?requests:worlds)?.length===0&&<p>{w.empty}</p>}
   {view==='applications'?<ul className="world-list">{requests?.map(t=><li className="world-row" key={t.id}>
    <strong>{w[t.state]}</strong><time dateTime={t.createdAt}>{new Date(t.createdAt).toLocaleDateString(locale)}</time>
   </li>)}</ul>:<ul className="world-list">{worlds?.map(t=><li key={t.id}>
    <Link className="world-row" to={'/worlds/'+t.id}>{t.visibility==='private'?<LockKeyhole size={17} aria-hidden/>:<Globe2 size={17} aria-hidden/>}
     <span><strong dir="auto">{t.name}</strong><small>{w[t.visibility]}{t.role!=='visitor'?' · '+w[t.role]:''}</small></span><ArrowUpRight size={17} aria-hidden/>
    </Link>
   </li>)}</ul>}
   <div className="world-actions">
    <button type="button" className="ui-pill" disabled={busy} onClick={()=>load(view)}>{w.refresh}</button>
    {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(view,cursor)}>{d.more}</button>}
   </div>
  </div>
 </>;
}

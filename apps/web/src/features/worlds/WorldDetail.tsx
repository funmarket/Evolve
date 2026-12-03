import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {worldsApi,type World,type Application} from './api.ts';
import {worldsCopy} from './copy.ts';
import {WorldStatus} from './WorldStatus.tsx';
import {WorldAdmin} from './WorldAdmin.tsx';
import {useWorldsAction} from './useWorldsAction.ts';

export function WorldDetail({user,locale,id}:{user:string;locale:Locale;id:string}){
 const w=worldsCopy(locale),d=draftCopy(locale),{run,busy,error}=useWorldsAction();
 const [world,setWorld]=useState<World|null>(null),[note,setNote]=useState(''),[request,setRequest]=useState<Application|null>(null);
 function load(){run(async s=>{const result=await worldsApi.get(user,s,id);if(!s.aborted)setWorld(result);},()=>setWorld(null));}
 useEffect(()=>{load();},[user,id]);
 return <>
  <div className="daily-panel world-stack">
   <div className="world-actions"><Link className="ui-pill" to="/worlds">{w.title}</Link><button className="ui-pill" type="button" disabled={busy} onClick={load}>{w.refresh}</button></div>
   <WorldStatus error={error} locale={locale}/>
   {busy&&!world&&<p role="status">{d.loading}</p>}
   {world&&<>
    <h2 dir="auto">{world.name}</h2><p>{w[world.visibility]}{world.role!=='visitor'?' · '+w[world.role]:''}</p>
    {world.summary&&<p className="world-summary" dir="auto">{world.summary}</p>}
    {world.role==='visitor'&&(request?<p role="status">{w[request.state]}</p>:<form className="world-stack" onSubmit={event=>{
     event.preventDefault();run(async signal=>{const r=await worldsApi.request(user,signal,id,note);if(!signal.aborted)setRequest(r);});
    }}>
     <label>{w.note}<input value={note} onChange={e=>setNote(e.target.value)} dir="auto" maxLength={160}/></label>
     <button className="ui-pill ui-pill--primary" type="submit" disabled={busy}>{w.apply}</button>
    </form>)}
   </>}
  </div>
  {world?.role==='owner'&&<WorldAdmin user={user} locale={locale} id={id} visibility={world.visibility}/>}
 </>;
}

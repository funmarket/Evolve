import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {PrivateApiError} from '../../auth/privateApi.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {socialCopy} from '../../localization/socialCopy.ts';
import type {Locale} from '../../localization/locales.ts';
import {driftApi,driftEnabled,type DriftSession} from './api.ts';
import {driftCopy} from './copy.ts';
import {DriftNickname} from './DriftNickname.tsx';
import {DriftRoom} from './DriftRoom.tsx';
import {useDriftViewport} from './useDriftViewport.ts';
import './drift.css';

export function DriftPage({webSession,locale}:{webSession:WebSession;locale:Locale}){
 const c=driftCopy(locale);
 if(driftEnabled&&webSession.state==='signedIn')return <DriftSessionPage key={webSession.session.user.id} user={webSession.session.user.id} locale={locale}/>;
 return <section className="empty-page"><h1>Drift</h1>
  <p>{!driftEnabled||webSession.state==='off'?socialCopy(locale).notLive:webSession.state==='loading'?c.loading:c.privacy}</p>
  {driftEnabled&&webSession.state==='guest'&&<Link className="primary" to="/signin" state={{next:'/drift'}}>{draftCopy(locale).signIn}</Link>}
 </section>;
}

function DriftSessionPage({user,locale}:{user:string;locale:Locale}){
 const c=driftCopy(locale),viewport=useDriftViewport(),navigate=useNavigate();
 const [session,setSession]=useState<DriftSession|null|undefined>(undefined);
 const [issue,setIssue]=useState<'error'|'taken'|null>(null),[busy,setBusy]=useState(false);
 const active=useRef<AbortController|null>(null);
 const run=useCallback(async<T,>(fn:(signal:AbortSignal)=>Promise<T>,success:(value:T)=>void)=>{
  if(active.current)return false;
  const request=new AbortController();active.current=request;setBusy(true);setIssue(null);
  try{
   const result=await fn(request.signal);
   if(request.signal.aborted)return false;
   success(result);return true;
  }catch(e){
   if(!request.signal.aborted)setIssue(e instanceof PrivateApiError&&e.status===409?'taken':'error');
   return false;
  }finally{if(active.current===request){active.current=null;setBusy(false);}}
 },[]);
 const reload=useCallback(()=>run(signal=>driftApi.session(user,signal),setSession),[run,user]);
 useEffect(()=>{
  void reload();
  return ()=>{active.current?.abort();active.current=null;};
 },[reload]);
 const expired=useCallback(()=>{
  active.current?.abort();active.current=null;setBusy(false);setSession(null);
 },[]);
 return <section className="drift-screen" ref={viewport} aria-label="Drift">
  {session?<DriftRoom c={c} locale={locale} user={user} session={session} busy={busy} actionError={issue?c[issue]:''}
   onRename={alias=>run(signal=>driftApi.nickname(user,signal,alias,true),setSession)}
   onLeave={()=>{void run(signal=>driftApi.leave(user,signal),()=>navigate('/cast'));}}
   onExpired={expired}/>:<div className="drift-lobby">
    <Link to="/cast">{c.back}</Link><h1>Drift</h1>
    {issue&&<p role="alert">{c[issue]}</p>}
    {session===undefined?(issue?<button className="primary" type="button" onClick={()=>void reload()}>{c.refresh}</button>:<p role="status">{c.loading}</p>):
     <DriftNickname c={c} busy={busy} onSave={alias=>void run(signal=>driftApi.nickname(user,signal,alias,false),setSession)}/>}
   </div>}
 </section>;
}

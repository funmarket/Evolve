import {useEffect,useRef,useState} from 'react';
import {Bell,Check,RefreshCw} from 'lucide-react';
import {Link} from 'react-router-dom';
import type {Label} from '../../localization/messages.ts';
import type {Locale} from '../../localization/locales.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import {PrivateApiError} from '../../auth/privateApi.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {notificationCopy} from './copy.ts';
import {notificationsApi,notificationsEnabled,notificationDestination,type NotificationItem} from './api.ts';
import './notifications.css';

type Props={t:(key:Label)=>string;locale:Locale;session:WebSession;onRead:()=>void};

function EmptyNotice({t}:{t:Props['t']}){
 return <div className="destination-empty" data-tone="coral">
  <span className="tile-icon"><Bell size={23} aria-hidden/></span>
  <h2>{t('notificationsEmptyTitle')}</h2><p>{t('notificationsEmptyBody')}</p>
 </div>;
}
export function NotificationsPage({t,locale,session,onRead}:Props){
 const c=draftCopy(locale);
 return <section className="destination">
  <div className="destination-heading"><h1>{t('notifications')}</h1><p>{t('notificationsIntro')}</p></div>
  {!notificationsEnabled||session.state==='off'?<EmptyNotice t={t}/>:
   session.state==='loading'?<p role="status">{c.loading}</p>:
   session.state!=='signedIn'?<Link className="ui-pill" to="/signin" state={{next:'/notifications'}}>{c.signIn}</Link>:
   <Inbox key={session.session.user.id} user={session.session.user.id} locale={locale} t={t} onRead={onRead}/>}
 </section>;
}

function Inbox({user,locale,t,onRead}:{user:string;locale:Locale;t:Props['t'];onRead:()=>void}){
 const c=notificationCopy(locale),d=draftCopy(locale);
 const [items,setItems]=useState<NotificationItem[]|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const current=useRef<AbortController|null>(null);
 function work(fn:(signal:AbortSignal)=>Promise<void>){
  if(current.current)return;
  const ac=new AbortController();current.current=ac;setBusy(true);setFailed(false);
  void fn(ac.signal).catch(()=>{
   if(!ac.signal.aborted){setItems(null);setCursor(null);setFailed(true);}
  }).finally(()=>{if(current.current===ac){current.current=null;setBusy(false);}});
 }
 function load(next:string|null=null){work(async signal=>{
  const page=await notificationsApi.list(user,signal,next);
  if(signal.aborted)return;
  setItems(prev=>next?[...new Map([...(prev??[]),...page.items].map(x=>[x.id,x])).values()]:page.items);
  setCursor(page.nextCursor);
 });}
 useEffect(()=>{
  load();
  const refresh=()=>{if(document.visibilityState==='visible')load();};
  document.addEventListener('visibilitychange',refresh);
  return ()=>{current.current?.abort();current.current=null;document.removeEventListener('visibilitychange',refresh);};
 },[user]);
 function mark(item:NotificationItem){
  work(async signal=>{
   try{
    const {readAt}=await notificationsApi.read(user,signal,item.id);
    if(!signal.aborted){setItems(rows=>rows?.map(x=>x.id===item.id?{...x,readAt}:x)??null);onRead();}
   }catch(e){
    if(!(e instanceof PrivateApiError)||e.status!==404)throw e;
    if(!signal.aborted){setItems(rows=>rows?.filter(x=>x.id!==item.id)??null);onRead();}
   }
  });
 }
 return <>
  <button type="button" className="ui-pill notifications-refresh" data-tone="blue" disabled={busy} onClick={()=>load()}><RefreshCw aria-hidden/>{c.refresh}</button>
  {failed&&<p role="alert">{d.fail}</p>}
  {items===null&&!failed&&<p role="status">{d.loading}</p>}
  {items?.length===0&&<EmptyNotice t={t}/>}
  <ul className="notifications-list">{items?.map(item=>{
   const destination=notificationDestination(item);
   if(!destination)return null;
   return <li className="destination-empty notifications-item" data-unread={!item.readAt} key={item.id}>
    <div className="notifications-title"><Bell size={18} aria-hidden/><h2>{c[item.kind]}</h2></div>
    <p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString(locale)}</time>{item.readAt&&<> · {c.readDone}</>}</p>
    <div className="notifications-actions"><Link to={destination} className="ui-pill" data-tone="rose">{c.open}</Link>
    {!item.readAt&&<button type="button" className="ui-pill" data-tone="mint" disabled={busy} onClick={()=>mark(item)}><Check aria-hidden/>{c.markRead}</button>}</div>
   </li>;
  })}</ul>
  {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{d.more}</button>}
 </>;
}

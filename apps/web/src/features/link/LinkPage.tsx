import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Link2,MailPlus,MessageCircle,RefreshCw,Send,ShieldBan} from 'lucide-react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {PrivateApiError} from '../../auth/privateApi.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {linkApi,linkEnabled,linkId,type Thread,type Message} from './api.ts';
import {linkCopy} from './copy.ts';
import './link.css';

export function LinkPage({session,locale}:{session:WebSession;locale:Locale}){
 const {id}=useParams();
 const c=linkCopy(locale),common=draftCopy(locale);
 if(!linkEnabled||session.state==='off'||(id&&!linkId.test(id)))return <section className="empty-page"><h1>{c.title}</h1><p>{c.unavailable}</p></section>;
 if(session.state==='loading')return <p role="status">{common.loading}</p>;
 if(session.state!=='signedIn')return <section className="empty-page"><h1>{c.title}</h1>
  <Link to="/signin" state={{next:id?'/messages/'+id:'/messages'}}>{common.signIn}</Link></section>;
 const user=session.session.user.id;
 return <section className="daily-page link-page">
  <header className="daily-banner" data-tone="rose"><div className="daily-banner-lead"><span className="daily-glyph"><MessageCircle size={24} aria-hidden/></span><div><h1>{c.title}</h1><p>{c.intro}</p></div></div></header>
  {id?<Conversation key={user+':'+id} user={user} id={id} locale={locale}/>:<Inbox key={user} user={user} locale={locale}/>}
 </section>;
}
function useAction(){
 const control=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<number|null>(null);
 useEffect(()=>()=>{control.current?.abort();control.current=null;},[]);
 function action(fn:(signal:AbortSignal)=>Promise<void>,onDenied?:()=>void){
  if(control.current)return;
  const ctl=new AbortController();control.current=ctl;setBusy(true);setError(null);
  void fn(ctl.signal).catch(e=>{
   if(ctl.signal.aborted)return;
   const status=e instanceof PrivateApiError?e.status:500;
   if(status===401||status===404)onDenied?.();
   setError(status);
  }).finally(()=>{if(control.current===ctl){control.current=null;setBusy(false);}});
 }
 return {action,busy,error};
}
function Status({error,locale}:{error:number|null;locale:Locale}){
 const c=linkCopy(locale),common=draftCopy(locale);
 return error?<p role="alert">{error===429?c.rate:error===404?c.unavailable:common.fail}</p>:null;
}
function label(t:Thread,c:ReturnType<typeof linkCopy>){
 return t.state==='accepted'?c.accepted:t.state==='declined'?c.declined:t.incoming?c.incoming:c.outgoing;
}
function Inbox({user,locale}:{user:string;locale:Locale}){
 const c=linkCopy(locale),common=draftCopy(locale),navigate=useNavigate();
 const [threads,setThreads]=useState<Thread[]|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const [reference,setReference]=useState<string|null|undefined>(undefined),[recipient,setRecipient]=useState('');
 const {action,busy,error}=useAction();
 function load(next:string|null=null){
  action(async signal=>{
   const result=await linkApi.list(user,signal,next),ref=next?null:await linkApi.reference(user,signal);
   if(!signal.aborted){
    setThreads(previous=>next?[...new Map([...(previous??[]),...result.items].map(t=>[t.id,t])).values()]:result.items);
    setCursor(result.nextCursor);if(ref)setReference(ref.reference);
   }
  },()=>{setThreads(null);setReference(undefined);});
 }
 useEffect(()=>{load();},[user]);
 function referenceAction(method:string){
  action(async signal=>{const result=await linkApi.reference(user,signal,method);if(!signal.aborted)setReference(result.reference);});
 }
 return <>
  <div className="daily-panel link-panel">
   <h2>{c.myReference}</h2><p>{c.referenceHint}</p>
   {reference===undefined?<button className="ui-pill" disabled={busy} onClick={()=>load()}>{c.refresh}</button>:
    reference?<div className="link-actions"><bdi className="link-reference" dir="ltr">{reference}</bdi><button type="button" className="ui-pill" disabled={busy} onClick={()=>referenceAction('DELETE')}>{c.removeReference}</button></div>:
    <button type="button" className="ui-pill" data-tone="violet" disabled={busy} onClick={()=>referenceAction('POST')}><Link2 aria-hidden/>{c.createReference}</button>}
  </div>
  <form className="daily-panel link-panel" onSubmit={e=>{e.preventDefault();const ref=recipient.trim();if(!linkId.test(ref))return;
   action(async signal=>{const t=await linkApi.start(user,signal,ref);if(!signal.aborted)navigate('/messages/'+t.id);});
  }}><label htmlFor="link-recipient">{c.enterReference}</label>
   <input id="link-recipient" dir="ltr" value={recipient} onChange={e=>setRecipient(e.target.value)} maxLength={36} required/>
   <button className="ui-pill ui-pill--primary" type="submit" disabled={busy||!linkId.test(recipient.trim())}><MailPlus aria-hidden/>{c.sendRequest}</button>
  </form>
  <div className="daily-panel link-panel">
   <button type="button" className="ui-pill" data-tone="blue" disabled={busy} onClick={()=>load()}><RefreshCw aria-hidden/>{c.refresh}</button>
   <Status error={error} locale={locale}/>
   {!threads&&!error&&<p role="status">{common.loading}</p>}
   {threads?.length===0&&<p>{c.empty}</p>}
   <ul className="link-list">{threads?.map(t=><li key={t.id}>
    <Link className="link-row" to={'/messages/'+t.id}><span><strong>{label(t,c)}</strong><small><time dateTime={t.updatedAt}>{new Date(t.updatedAt).toLocaleString(locale)}</time> · <bdi>{t.id.slice(0,8)}</bdi></small></span><ArrowUpRight size={18} aria-hidden/></Link>
   </li>)}</ul>
   {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{common.more}</button>}
  </div>
  <BlockList user={user} locale={locale} onChange={()=>load()}/>
 </>;
}
function BlockList({user,locale,onChange}:{user:string;locale:Locale;onChange:()=>void}){
 const c=linkCopy(locale),common=draftCopy(locale);
 const [records,setRecords]=useState<{id:string;createdAt:string}[]|null>(null),[cursor,setCursor]=useState<string|null>(null);
 const {action,busy,error}=useAction();
 function load(next:string|null=null){action(async signal=>{
  const page=await linkApi.blocks(user,signal,next);
  if(!signal.aborted){setRecords(previous=>next?[...new Map([...(previous??[]),...page.items].map(row=>[row.id,row])).values()]:page.items);setCursor(page.nextCursor);}
 });}
 return <details className="daily-panel link-panel" onToggle={e=>{if(e.currentTarget.open&&!records)load();}}>
  <summary>{c.blocks}</summary>
  {error&&<><Status error={error} locale={locale}/><button type="button" className="ui-pill" onClick={()=>load()}>{c.refresh}</button></>}
  {!records&&!error&&<p role="status">{common.loading}</p>}
  {records?.length===0&&<p>{c.noBlocks}</p>}
  <ul className="link-list">{records?.map(row=><li key={row.id} className="link-actions">
   <bdi>{row.id.slice(0,8)}</bdi><time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString(locale)}</time>
   <button type="button" className="ui-pill" disabled={busy} onClick={()=>action(async signal=>{
    await linkApi.unblock(user,signal,row.id);
    if(!signal.aborted){setRecords(previous=>previous?.filter(item=>item.id!==row.id)??[]);onChange();}
   })}>{c.unblock}</button>
  </li>)}</ul>
  {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{common.more}</button>}
 </details>;
}
function Conversation({user,id,locale}:{user:string;id:string;locale:Locale}){
 const c=linkCopy(locale),common=draftCopy(locale),navigate=useNavigate();
 const [thread,setThread]=useState<Thread|null>(null),[rows,setRows]=useState<Message[]>([]);
 const [cursor,setCursor]=useState<string|null>(null),[body,setBody]=useState(''),[confirm,setConfirm]=useState(false);
 const pending=useRef<{text:string;nonce:string}|null>(null);
 const {busy,action,error}=useAction();
 const denied=()=>{setThread(null);setRows([]);setCursor(null);};
 async function fetchThread(signal:AbortSignal,next:string|null=null){
  const t=await linkApi.thread(user,signal,id);
  const page=t.state==='accepted'?await linkApi.messages(user,signal,id,next):null;
  if(signal.aborted)return;
  setThread(t);
  setRows(previous=>next?[...new Map([...previous,...(page?.items??[])].map(m=>[m.id,m])).values()]:page?.items??[]);
  setCursor(page?.nextCursor??null);
 }
 function load(next:string|null=null){action(signal=>fetchThread(signal,next),denied);}
 useEffect(()=>{load();},[user,id]);
 return <div className="daily-panel link-panel">
  <div className="link-actions"><Link className="ui-pill" to="/messages">{c.title}</Link>
   <button type="button" className="ui-pill" data-tone="blue" disabled={busy} onClick={()=>load()}><RefreshCw aria-hidden/>{c.refresh}</button></div>
  <Status error={error} locale={locale}/>
  {!thread&&!error&&<p role="status">{common.loading}</p>}
  {thread&&<>
   <h2>{label(thread,c)} <bdi dir="ltr">{thread.id.slice(0,8)}</bdi></h2>
   {thread.state==='pending'&&thread.incoming&&<div className="link-actions">
    {([true,false] as const).map(accept=><button key={String(accept)} className={accept?'ui-pill ui-pill--primary':'ui-pill'} type="button" disabled={busy} onClick={()=>action(async signal=>{
     const t=await linkApi.decide(user,signal,id,accept);if(!signal.aborted)setThread(t);
    },denied)}>{accept?c.accept:c.decline}</button>)}
   </div>}
   {thread.state==='accepted'&&<>
    {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{common.more}</button>}
    {!rows.length&&<p>{c.noMessages}</p>}
    <ul className="link-list link-messages">{[...rows].reverse().map(m=><li key={m.id} data-mine={m.isMine}>
     <small>{m.isMine?c.me:c.member} · <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString(locale)}</time></small>
     <p dir="auto">{m.body}</p>
    </li>)}</ul>
    <form className="link-panel" onSubmit={event=>{
     event.preventDefault();const text=body.trim();if(!text)return;
     if(pending.current?.text!==text)pending.current={text,nonce:crypto.randomUUID()};
     const draft=pending.current;
     action(async signal=>{
      const fresh=await linkApi.send(user,signal,id,draft.text,draft.nonce);
      if(signal.aborted)return;
      setRows(previous=>[fresh,...previous.filter(m=>m.id!==fresh.id)]);setBody('');pending.current=null;
     },denied);
    }}>
     <label htmlFor="link-body">{c.reply}</label>
     <textarea id="link-body" value={body} dir="auto" readOnly={busy} maxLength={2000} required rows={3} onChange={e=>setBody(e.target.value)}/>
     <button className="ui-pill ui-pill--primary" data-tone="rose" type="submit" disabled={busy||!body.trim()}><Send aria-hidden/>{c.send}</button>
    </form>
   </>}
   {confirm?<div className="link-panel"><p>{c.blockedHint}</p><div className="link-actions">
    <button type="button" className="ui-pill" disabled={busy} onClick={()=>setConfirm(false)}>{c.cancel}</button>
    <button type="button" className="ui-pill" data-tone="coral" disabled={busy} onClick={()=>action(async signal=>{await linkApi.block(user,signal,id);if(!signal.aborted){denied();navigate('/messages',{replace:true});}},denied)}>{c.block}</button></div></div>:
    <button type="button" className="ui-pill" data-tone="coral" disabled={busy} onClick={()=>setConfirm(true)}><ShieldBan aria-hidden/>{c.block}</button>}
  </>}
 </div>;
}

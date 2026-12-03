import {useEffect,useRef,useState, type ReactNode} from 'react';
import {Bookmark,Heart,Link2,MessageCircle,Radio,Trash2,UserRound} from 'lucide-react';
import {Link,useParams} from 'react-router-dom';
import {PrivateApiError} from '../../auth/privateApi.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {socialCopy} from '../../localization/socialCopy.ts';
import {pulseApi,pulseEnabled,pulsePostId,type PulsePost,type PulseComment} from './api.ts';
import {pulseCopy} from './copy.ts';

export function Pulse({session,locale,id}:{session:WebSession;locale:Locale;id?:string}){
 const c=pulseCopy(locale),common=draftCopy(locale);
 if(!pulseEnabled||session.state==='off'||(id&&!pulsePostId.test(id)))return <div className="daily-empty"><Radio size={19} aria-hidden/><p>{id?c.unavailable:socialCopy(locale).feedOff}</p></div>;
 if(session.state==='loading')return <p role="status">{common.loading}</p>;
 if(session.state!=='signedIn')return <div className="pulse-guest"><p>{c.privateAudience}</p><Link className="ui-pill" to="/signin" state={{next:id?'/posts/'+id:'/'}}>{common.signIn}</Link></div>;
 return <SignedPulse key={session.session.user.id+':'+(id??'feed')} user={session.session.user.id} locale={locale} id={id}/>;
}

export function PulsePostRoute({session,locale}:{session:WebSession;locale:Locale}){
 const {id}=useParams();
 return <article className="daily-page daily-panel"><h1>{pulseCopy(locale).feed}</h1><Pulse id={id} session={session} locale={locale}/></article>;
}

function usePulseAction(){
 const current=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<'missing'|'failed'|null>(null);
 useEffect(()=>()=>{current.current?.abort();current.current=null;},[]);
 function run(task:(signal:AbortSignal)=>Promise<void>) {
  if(current.current)return;
  const control=new AbortController();
  current.current=control;setBusy(true);setError(null);
  void task(control.signal).catch(e=>{
   if(!control.signal.aborted)setError(e instanceof PrivateApiError&&e.status===404?'missing':'failed');
  }).finally(()=>{
   if(current.current===control){current.current=null;setBusy(false);}
  });
 }
 return {run,busy,error};
}

function SignedPulse({user,id,locale}:{user:string;id?:string;locale:Locale}){
 const c=pulseCopy(locale),common=draftCopy(locale);
 const [items,setItems]=useState<PulsePost[]|null>(null),[cursor,setCursor]=useState<string|null>(null),[body,setBody]=useState('');
 const {run,busy,error}=usePulseAction();
 function load(next:string|null=null){
  run(async signal=>{
   const result=id?{items:[await pulseApi.get(user,id,signal)],nextCursor:null}:await pulseApi.list(user,signal,next);
   if(signal.aborted)return;
   setItems(previous=>next?[...new Map([...(previous??[]),...result.items].map(x=>[x.id,x])).values()]:result.items);
   setCursor(result.nextCursor);
  });
 }
 useEffect(()=>{load();},[user,id]);
 return <div className="pulse-flow">
  {!id&&<form className="pulse-composer" onSubmit={event=>{
   event.preventDefault();if(!body.trim())return;
   run(async signal=>{const post=await pulseApi.post(user,body,signal);if(!signal.aborted){setBody('');setItems(previous=>[post,...(previous??[]).filter(x=>x.id!==post.id)]);}});
  }}>
   <label htmlFor="pulse-body">{c.compose}</label>
   <textarea id="pulse-body" dir="auto" rows={2} value={body} maxLength={2000} onChange={e=>setBody(e.target.value)} readOnly={busy} required/>
   <div className="pulse-row"><small>{c.audience}</small><button className="ui-pill ui-pill--primary" type="submit" data-tone="mint" disabled={busy||!body.trim()}>{c.post}</button></div>
  </form>}
  {error&&<div role="alert"><p>{error==='missing'&&id?c.unavailable:common.fail}</p>{!items&&error!=='missing'&&<button type="button" className="ui-pill" onClick={()=>load()}>{c.retry}</button>}</div>}
  {!items&&!error&&<p role="status">{common.loading}</p>}
  {items?.length===0&&<p role="status">{id?c.unavailable:c.empty}</p>}
  {items?.map(post=><PostCard key={post.id} user={user} locale={locale} post={post} openInitially={Boolean(id)}
     replace={next=>setItems(previous=>previous?.map(x=>x.id===next.id?next:x)??[])}
     remove={()=>setItems(previous=>previous?.filter(x=>x.id!==post.id)??[])}/>)}
  {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{common.more}</button>}
 </div>;
}

function PostCard({post,openInitially,user,locale,replace,remove}:{post:PulsePost;openInitially:boolean;user:string;locale:Locale;replace:(post:PulsePost)=>void;remove:()=>void}){
 const c=pulseCopy(locale),common=draftCopy(locale);
 const {run,busy,error}=usePulseAction();
 const [open,setOpen]=useState(openInitially),[confirm,setConfirm]=useState(false),[share,setShare]=useState(false),[copy,setCopy]=useState<'copied'|'error'|null>(null);
 const url='/posts/'+encodeURIComponent(post.id);
 return <article className="pulse-post">
  <PostHeader mine={post.isMine} timestamp={post.createdAt} locale={locale}/>
  <p className="pulse-text" dir="auto">{post.body}</p>
  {error&&<p role="alert">{common.fail}</p>}
  <div className="pulse-actions">
   <button type="button" className="ui-pill" data-tone="rose" aria-label={c.react} aria-pressed={post.reacted} disabled={busy} onClick={()=>run(async signal=>{const next=await pulseApi.toggle(user,post.id,'reaction',!post.reacted,signal);if(!signal.aborted)replace(next);})}><Heart size={16} aria-hidden/>{post.reactionCount}</button>
   <button type="button" className="ui-pill" data-tone="blue" aria-label={c.comment} aria-expanded={open} onClick={()=>setOpen(value=>!value)}><MessageCircle size={16} aria-hidden/>{post.commentCount}</button>
   <button type="button" className="ui-pill" data-tone="amber" aria-label={c.bookmark} aria-pressed={post.bookmarked} disabled={busy} onClick={()=>run(async signal=>{const next=await pulseApi.toggle(user,post.id,'bookmark',!post.bookmarked,signal);if(!signal.aborted)replace(next);})}><Bookmark size={16} aria-hidden/></button>
   <button type="button" className="ui-pill" data-tone="teal" aria-label={c.share} aria-expanded={share} onClick={()=>{setShare(value=>!value);setCopy(null);}}><Link2 size={16} aria-hidden/></button>
   {post.isMine&&<button type="button" className="ui-pill" data-tone="coral" aria-label={c.delete} aria-expanded={confirm} disabled={busy} onClick={()=>setConfirm(value=>!value)}><Trash2 size={16} aria-hidden/></button>}
  </div>
  {share&&<div className="pulse-share">
   <Link to={url} className="pulse-share-url" dir="ltr">{url}</Link>
   <button type="button" className="ui-pill" onClick={()=>{void (async()=>{try{await navigator.clipboard.writeText(new URL(url,window.location.origin).href);setCopy('copied');}catch{setCopy('error');}})();}}>{c.copyLink}</button>
   {copy&&<p role={copy==='error'?'alert':'status'}>{copy==='error'?common.fail:c.linked}</p>}
  </div>}
  {confirm&&<Confirmation label={c.confirm} action={c.delete} cancel={c.cancel} disabled={busy} close={()=>setConfirm(false)} commit={()=>run(async signal=>{await pulseApi.remove(user,post.id,signal);if(!signal.aborted)remove();})}/>}
  {open&&<Comments user={user} postId={post.id} locale={locale} refreshPost={async signal=>{const next=await pulseApi.get(user,post.id,signal);if(!signal.aborted)replace(next);}}/>}
 </article>;
}

function PostHeader({mine,timestamp,locale}:{mine:boolean;timestamp:string;locale:Locale}){
 const c=pulseCopy(locale);
 return <header className="pulse-author"><span className="daily-glyph" data-tone="mint"><UserRound size={17} aria-hidden/></span><div><strong>{mine?c.you:c.member}</strong><time dateTime={timestamp}>{new Date(timestamp).toLocaleString(locale,{dateStyle:'medium',timeStyle:'short'})}</time></div></header>;
}

function Confirmation({label,action,cancel,disabled,close,commit}:{label:string;action:string;cancel:string;disabled:boolean;close:()=>void;commit:()=>void}){
 return <div className="pulse-row"><p>{label}</p><button type="button" className="ui-pill" disabled={disabled} onClick={close}>{cancel}</button><button type="button" className="ui-pill" data-tone="coral" disabled={disabled} onClick={commit}>{action}</button></div>;
}

function CommentListItem({value,user,postId,locale,onRemoved}:{value:PulseComment;user:string;postId:string;locale:Locale;onRemoved:(signal:AbortSignal)=>Promise<void>}){
 const c=pulseCopy(locale),common=draftCopy(locale);
 const [confirm,setConfirm]=useState(false);
 const {run,busy,error}=usePulseAction();
 return <li className="pulse-comment">
  <PostHeader mine={value.isMine} timestamp={value.createdAt} locale={locale}/>
  <p className="pulse-text" dir="auto">{value.body}</p>
  {error&&<p role="alert">{common.fail}</p>}
  {value.isMine&&(!confirm?<button type="button" className="ui-pill" onClick={()=>setConfirm(true)}>{c.delete}</button>:<Confirmation label={c.confirm} action={c.delete} cancel={c.cancel} disabled={busy} close={()=>setConfirm(false)} commit={()=>run(async signal=>{
   await pulseApi.removeComment(user,postId,value.id,signal);
   if(!signal.aborted)await onRemoved(signal);
  })}/>)}
 </li>;
}

function Comments({user,postId,locale,refreshPost}:{user:string;postId:string;locale:Locale;refreshPost:(signal:AbortSignal)=>Promise<void>}){
 const c=pulseCopy(locale),common=draftCopy(locale);
 const [rows,setRows]=useState<PulseComment[]|null>(null),[cursor,setCursor]=useState<string|null>(null),[body,setBody]=useState('');
 const {run,busy,error}=usePulseAction();
 function load(next:string|null=null){run(async signal=>{
  const result=await pulseApi.comments(user,postId,signal,next);
  if(!signal.aborted){
   setRows(previous=>next?[...new Map([...(previous??[]),...result.items].map(x=>[x.id,x])).values()]:result.items);
   setCursor(result.nextCursor);
  }
 });}
 useEffect(()=>{load();},[user,postId]);
 const status:ReactNode=error?<p role="alert">{common.fail}</p>:rows===null?<p role="status">{common.loading}</p>:rows.length===0?<p>{c.noComments}</p>:null;
 return <section className="pulse-comments" aria-label={c.comment}>
  {status}
  <ul>{rows?.map(value=><CommentListItem key={value.id} value={value} user={user} postId={postId} locale={locale} onRemoved={async signal=>{
   setRows(prev=>prev?.filter(x=>x.id!==value.id)??[]);
   await refreshPost(signal).catch(()=>{});
  }}/>)}</ul>
  {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>load(cursor)}>{common.more}</button>}
  <form className="pulse-composer" onSubmit={event=>{
   event.preventDefault();if(!body.trim())return;
   run(async signal=>{
    const value=await pulseApi.comment(user,postId,body,signal);
    if(!signal.aborted){setRows(prev=>[value,...(prev??[])]);setBody('');await refreshPost(signal).catch(()=>{});}
   });
  }}>
   <label htmlFor={'pulse-reply-'+postId}>{c.reply}</label>
   <textarea id={'pulse-reply-'+postId} rows={2} dir="auto" value={body} maxLength={1000} readOnly={busy} onChange={e=>setBody(e.target.value)} required/>
   <div className="pulse-row"><button type="submit" className="ui-pill" data-tone="blue" disabled={busy||!body.trim()}>{c.reply}</button></div>
  </form>
 </section>;
}

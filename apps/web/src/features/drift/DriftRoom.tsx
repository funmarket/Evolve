import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,BottleWine,Clock3,LogOut,MessageCircle,MoreVertical,RefreshCw,UserRound} from 'lucide-react';
import {Link} from 'react-router-dom';
import {messages as shellCopy} from '../../localization/messages.ts';
import type {Locale} from '../../localization/locales.ts';
import {Overlay} from '../../shell/Overlay.tsx';
import type {DriftSession} from './api.ts';
import {useDriftMessages} from './useDriftMessages.ts';
import {DriftComposer} from './DriftComposer.tsx';
import {DriftNickname} from './DriftNickname.tsx';
import type {DriftCopy} from './copy.ts';

function clock(seconds:number){
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}

export function DriftRoom({c,locale,user,session,onRename,onLeave,onExpired,busy,actionError}:{
 c:DriftCopy;locale:Locale;user:string;session:DriftSession;onRename:(name:string)=>Promise<boolean>;
 onLeave:()=>void;onExpired:()=>void;busy:boolean;actionError:string;
}){
 const [editing,setEditing]=useState(false),[now,setNow]=useState(Date.now);
 const menu=useRef<HTMLDetailsElement>(null);
 const {messages,issue,stream,refresh,send,rememberScroll}=useDriftMessages(user,onExpired);
 const left=Math.max(0,Math.ceil((Date.parse(session.expiresAt)-now)/1000));
 useEffect(()=>{
  const tick=window.setInterval(()=>setNow(Date.now()),1000);
  return ()=>clearInterval(tick);
 },[]);
 useEffect(()=>{if(left===0)onExpired();},[left,onExpired]);
 const when=new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit'});
 return <>
  <header className="drift-header" dir="ltr">
   <div className="drift-header-title">
    <button type="button" className="drift-icon" aria-label={c.leave} onClick={onLeave} disabled={busy}><ArrowLeft size={20}/></button>
    <span className="drift-wave" aria-hidden>🌊</span>
    <div><h1>Drift</h1><p><span className="drift-dot"/><bdi>{session.alias}</bdi></p></div>
   </div>
   <div className="drift-header-tools">
    <div className="drift-timer" aria-label={c.timer}><span><Clock3 size={13}/><b>{clock(left)}</b></span><small dir="auto">{c.timer}</small></div>
    <button type="button" className="drift-icon" aria-label={c.refresh} onClick={()=>void refresh()}><RefreshCw size={17}/></button>
    <details ref={menu} className="drift-menu" onKeyDown={e=>{if(e.key==='Escape')menu.current?.removeAttribute('open');}}>
     <summary className="drift-icon" aria-label={c.options}><MoreVertical size={20}/></summary>
     <div className="drift-menu-body" dir="auto">
      <button type="button" onClick={()=>{menu.current?.removeAttribute('open');setEditing(true);}}><UserRound size={16}/>{c.change}</button>
      <Link to="/cast"><BottleWine size={16}/>Cast</Link>
      <Link to="/messages"><MessageCircle size={16}/>{shellCopy[locale].inbox}</Link>
      <button type="button" disabled={busy} onClick={onLeave}><LogOut size={16}/>{c.leave}</button>
     </div>
    </details>
   </div>
  </header>
  {(actionError||issue)&&<p className="drift-issue" role="alert">{actionError||c.error}</p>}
  <div className="drift-history" ref={stream} tabIndex={0} aria-label="Drift" onScroll={e=>rememberScroll(e.currentTarget)}>
   {messages===null&&!issue?<p role="status">{c.loading}</p>:
    messages?.length?<ol className="drift-lines">{[...messages].reverse().map(line=><li className="drift-line" data-mine={line.isMine} key={line.id}>
     <span className="drift-initial" aria-hidden>{line.alias.slice(0,1).toUpperCase()}</span>
     <div className="drift-bubble"><header><bdi>{line.alias}</bdi><time dateTime={line.createdAt}>{when.format(new Date(line.createdAt))}</time></header><p dir="auto">{line.body}</p></div>
    </li>)}</ol>:!issue&&<div className="drift-quiet"><span className="drift-wave" aria-hidden>🌊</span><h2>{c.quiet}</h2><p>{c.start}</p></div>}
  </div>
  <DriftComposer c={c} onSend={send}/>
  {editing&&<Overlay kind="sheet" title={c.change} closeLabel={shellCopy[locale].close} onClose={()=>setEditing(false)}>
   {actionError&&<p role="alert">{actionError}</p>}
   <DriftNickname c={c} busy={busy} existing={session.alias} onSave={async name=>{if(await onRename(name))setEditing(false);}}/>
  </Overlay>}
 </>;
}

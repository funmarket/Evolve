import {BottleWine,Clock3,RefreshCw,Waves} from 'lucide-react';
import type {Locale} from '../../localization/locales.ts';
import {messages} from '../../localization/messages.ts';
import {socialCopy} from '../../localization/socialCopy.ts';
import {castCopy} from './copy.ts';
import {useCastFlow} from './useCastFlow.ts';

export function CastPoolPanel({user,locale}:{user:string;locale:Locale}){
 const c=castCopy(locale),social=socialCopy(locale);
 const flow=useCastFlow(user);
 const length=[...flow.body].length;
 const time=new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit'});
 return <section className="daily-panel cast-pool" aria-label={social.bottle}>
  <div className="cast-pool-tabs" aria-label={social.cast}>
   <button type="button" disabled={flow.busy} aria-pressed={flow.tab==='launch'} onClick={()=>flow.setTab('launch')}><BottleWine size={18} aria-hidden/>{c.launch}</button>
   <button type="button" disabled={flow.busy} aria-pressed={flow.tab==='floating'} onClick={()=>flow.setTab('floating')}><Waves size={18} aria-hidden/>{c.floating}</button>
  </div>
  {flow.notice&&<p role={flow.notice==='castDone'?'status':'alert'}>{c[flow.notice]}</p>}
  {flow.chat&&<section className="cast-opened" aria-label={c.opened}>
   <header><h2>{c.opened}</h2><button className="icon-button" type="button" aria-label={messages[locale].close} onClick={()=>flow.setChat(null)}>×</button></header>
   <p dir="auto" className="cast-content">{flow.chat.firstMessage.body}</p>
   <p>{c.repliesOff}</p>
  </section>}
  {flow.tab==='launch'?<form className="cast-compose" onSubmit={e=>{e.preventDefault();void flow.launch();}}>
   <label htmlFor="cast-message">{c.message}<small aria-live="off">{length} / 240</small></label>
   <textarea id="cast-message" rows={4} dir="auto" value={flow.body} maxLength={480} readOnly={flow.busy} onChange={e=>flow.setBody(e.target.value)}/>
   <p>{c.privacy}</p>
   <button type="submit" className="primary" disabled={flow.busy||length>240||!flow.body.trim()}><BottleWine size={18} aria-hidden/>{c.launch}</button>
  </form>:<div className="cast-floating">
   <button type="button" className="icon-button" aria-label={c.refresh} disabled={flow.busy} onClick={()=>void flow.refresh()}><RefreshCw size={18} aria-hidden/></button>
   {flow.retryId&&!flow.bottles?.some(b=>b.id===flow.retryId)&&<button type="button" disabled={flow.busy} className="primary" onClick={()=>{if(flow.retryId)void flow.pickUp(flow.retryId);}}>{c.retry}</button>}
   {flow.readError?<p role="alert">{c.error}</p>:!flow.bottles?<p role="status">{c.loading}</p>:flow.bottles.length===0?<p>{c.empty}</p>:
    <ul>{flow.bottles.map(bottle=><li key={bottle.id}>
     <span><Clock3 size={17} aria-hidden/><time dateTime={bottle.expiresAt}>{time.format(new Date(bottle.expiresAt))}</time></span>
     <button type="button" className="primary" disabled={flow.busy} onClick={()=>void flow.pickUp(bottle.id)}>{c.pickup}</button>
    </li>)}</ul>}
  </div>}
 </section>;
}

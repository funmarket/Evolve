import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import type {WebSession} from '../../auth/useWebSession.ts';
import {privateApi,PrivateApiError} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {messages} from '../../localization/messages.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {draftApi,type Draft} from '../drafts/draftApi.ts';
import {forgeCopy} from '../drafts/forgeCopy.ts';
import {originCopy} from '../origin/copy.ts';
import {uuid} from '../origin/api.ts';
import {RestrictedImageUpload} from '../media/RestrictedImageUpload.tsx';
import {mediaCopy} from '../media/copy.ts';
import {ProfessionalDetailsEditor} from './ProfessionalDetailsEditor.tsx';
import {coverCopy} from './coverCopy.ts';
import {FundingInbox} from './FundingInbox.tsx';
import {passportCopy,passportControls} from './copy.ts';

type Credit={id:string;displayName:string|null;role:string;statement:string;allowHiring:boolean};
type Model={
 profile:{displayName:string;headline:string}|null;
 shared:(Credit&{withdrawn:boolean;recipient:string;project:string})[];
 received:Credit[];
 inquiries:{id:string;note:string;at:string;sent:boolean}[];
};
const route='/api/v1/passport';
export function PassportPage({session,locale,onAvatarChange}:{session:WebSession;locale:Locale;onAvatarChange:()=>void}){
 const labels=messages[locale], common=draftCopy(locale);
 const {state}=useLocation();
 if(session.state==='loading')return <p role="status">{common.loading}</p>;
 if(session.state!=='signedIn')return <section className="destination">
  <h1>{labels.profile}</h1>
  {session.state==='off'?<p>{common.unavailable}</p>:<Link className="ui-pill" to="/signin" state={{next:'/profile'}}>{common.signIn}</Link>}
 </section>;
 const candidate=typeof state?.closedProject==='string'&&uuid.test(state.closedProject)?state.closedProject:'';
 return <SignedPassport key={session.session.user.id} user={session.session.user.id} locale={locale} candidate={candidate} onAvatarChange={onAvatarChange}/>;
}
function SignedPassport({user,locale,candidate,onAvatarChange}:{user:string;locale:Locale;candidate:string;onAvatarChange:()=>void}){
 const c=passportCopy(locale), controls=passportControls(locale), common=draftCopy(locale), forge=forgeCopy(locale), origin=originCopy(locale);
 const [model,setModel]=useState<Model|null>(null);
 const [drafts,setDrafts]=useState<Draft[]>([]);
 const [cursor,setCursor]=useState<string|null>(null);
 const [name,setName]=useState(''), [headline,setHeadline]=useState('');
 const [project,setProject]=useState(candidate), [recipient,setRecipient]=useState('');
 const [role,setRole]=useState(''), [statement,setStatement]=useState('');
 const [consent,setConsent]=useState(false), [allowHiring,setAllowHiring]=useState(false);
 const [note,setNote]=useState(''), [contact,setContact]=useState('');
 const [busy,setBusy]=useState(false), [error,setError]=useState<string|null>(null);
 const [loading,setLoading]=useState(true),[loaded,setLoaded]=useState(0);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>{
  const ctl=new AbortController();
  Promise.all([privateApi<Model>(route,user,{signal:ctl.signal}),draftApi.list(user,null,ctl.signal),
    candidate?draftApi.get(candidate,user,ctl.signal).catch(()=>null):Promise.resolve(null)])
   .then(([data,page,one])=>{
    if(!ctl.signal.aborted){setModel(data);setName(data.profile?.displayName??'');setHeadline(data.profile?.headline??'');
     setDrafts(one&&!page.items.some(p=>p.id===one.id)?[one,...page.items]:page.items);setCursor(page.nextCursor);}
   }).catch(e=>{if(!ctl.signal.aborted)setError(e instanceof PrivateApiError&&e.status===503?common.unavailable:common.fail);})
   .finally(()=>{if(!ctl.signal.aborted)setLoading(false);});
  return ()=>{ctl.abort();active.current?.abort();};
 },[user,candidate,loaded,common.fail,common.unavailable]);
 async function run(action:(signal:AbortSignal)=>Promise<void>){
  if(active.current)return;
  const ctl=new AbortController();active.current=ctl;setBusy(true);setError(null);
  try{await action(ctl.signal);}
  catch{if(!ctl.signal.aborted)setError(common.fail);}
  finally{if(!ctl.signal.aborted){active.current=null;setBusy(false);}}
 }
 function mutate(path:string,body:unknown,reset?:()=>void){
  void run(async signal=>{
   await privateApi(route+path,user,{signal,method:'POST',body:JSON.stringify(body)});
   const data=await privateApi<Model>(route,user,{signal});
   if(!signal.aborted){setModel(data);reset?.();}
  });
 }
 const closed=drafts.filter(d=>d.closeReason!==null);
 return <section className="destination draft-screen">
  <h1>{messages[locale].profile}</h1><p>{c.selfReported}</p>
  {loading&&<p role="status">{common.loading}</p>}
  {error&&<p role="alert">{error}</p>}
  {!model&&!loading&&<button type="button" className="ui-pill" onClick={()=>{setError(null);setLoading(true);setLoaded(n=>n+1);}}>{common.reload}</button>}
  {model&&<>
   <form className="draft-form" onSubmit={e=>{e.preventDefault();mutate('/profile',{displayName:name,headline});}}>
    <label>{c.name}<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)} dir="auto"/></label>
    <label>{c.headline}<input maxLength={140} value={headline} onChange={e=>setHeadline(e.target.value)} dir="auto"/></label>
    <button className="ui-pill" type="submit" disabled={busy||!name.trim()}>{controls.save}</button>
   </form>
   {model.profile&&<RestrictedImageUpload path="/api/v1/passport/avatar" user={user} onChange={onAvatarChange}
     labels={{...mediaCopy(locale),loading:common.loading,error:common.fail,saved:controls.save}}/>}
   {model.profile&&<RestrictedImageUpload path="/api/v1/passport/cover" user={user} kind="cover"
     labels={{...coverCopy(locale),loading:common.loading,error:common.fail,saved:controls.save}}/>}
   {model.profile&&<ProfessionalDetailsEditor user={user} locale={locale}/>}
   <h2>{c.share}</h2>
   {!closed.length&&<p>{c.empty} <Link to="/drafts">{common.drafts}</Link></p>}
   {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
    const data=await draftApi.list(user,cursor,signal);
    if(!signal.aborted){setDrafts(previous=>[...new Map([...previous,...data.items].map(x=>[x.id,x])).values()]);setCursor(data.nextCursor);}
   })}>{common.more}</button>}
   {closed.length>0&&<form className="draft-form" onSubmit={e=>{e.preventDefault();mutate('/credits',
    {project,recipient:recipient.trim(),role,statement,allowHiring,consent},()=>{setConsent(false);setAllowHiring(false);setRecipient('');setRole('');setStatement('');});}}>
    <label>{c.closed}<select required value={project} onChange={e=>setProject(e.target.value)}>
     <option value="" disabled>{c.closed}</option>
     {closed.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
    <label>{origin.recipient}<input dir="ltr" maxLength={36} value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
    <label>{forge.role}<input required maxLength={80} value={role} onChange={e=>setRole(e.target.value)} dir="auto"/></label>
    <label>{c.contribution}<textarea required maxLength={400} rows={3} value={statement} onChange={e=>setStatement(e.target.value)} dir="auto"/></label>
    <label className="passport-check"><input type="checkbox" checked={allowHiring} onChange={e=>setAllowHiring(e.target.checked)}/>{c.allowContact}</label>
    {model.profile&&<p>{c.name}: <bdi>{model.profile.displayName}</bdi></p>}
    <label className="passport-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{c.consent}</label>
    <button type="submit" className="ui-pill" disabled={busy||!consent||!closed.some(d=>d.id===project)||!uuid.test(recipient.trim())}>{c.share}</button>
   </form>}
   <section><h2>{c.sent}</h2>{!model.shared.length&&<p>{c.empty}</p>}
   <ul className="forge-versions">{model.shared.map(x=><li key={x.id}>
    <strong dir="auto">{x.role}</strong><p dir="auto">{x.statement}</p><bdi>{x.recipient}</bdi>{' '}
    {x.withdrawn?c.withdrawn:<button className="ui-pill" type="button" disabled={busy} onClick={()=>mutate('/withdraw',{credit:x.id})}>{origin.revoke}</button>}
   </li>)}</ul></section>
   <section><h2>{c.received}</h2>{!model.received.length&&<p>{c.empty}</p>}
   <ul className="forge-versions">{model.received.map(x=><li key={x.id}>
    <strong dir="auto">{x.displayName?x.displayName+' · ':''}{x.role}</strong><p dir="auto">{x.statement}</p><small>{c.selfReported}</small>
    {x.allowHiring&&contact!==x.id&&<div><button className="ui-pill" type="button" disabled={busy} onClick={()=>{setContact(x.id);setNote('');}}>{c.send}</button></div>}
    {x.allowHiring&&contact===x.id&&<form className="draft-form" onSubmit={e=>{e.preventDefault();mutate('/contact',{credit:x.id,note},()=>{setContact('');setNote('');});}}>
     <label>{c.note}<textarea required rows={3} maxLength={800} dir="auto" value={note} onChange={e=>setNote(e.target.value)}/></label>
     <button type="submit" className="ui-pill" disabled={busy||!note.trim()}>{c.send}</button>
     <button type="button" className="ui-pill" onClick={()=>setContact('')}>{forge.cancel}</button>
    </form>}
   </li>)}</ul></section>
   <section><h2>{c.hiring}</h2>{!model.inquiries.length&&<p>{c.empty}</p>}
    <ul className="forge-versions">{model.inquiries.map(x=><li key={x.id}>
     {x.sent?controls.sent:controls.received} · <time dateTime={x.at}>{new Date(x.at).toLocaleString(locale)}</time><p dir="auto">{x.note}</p>
    </li>)}</ul></section>
  </>}
  {model&&<FundingInbox user={user} locale={locale}/> }
 </section>;
}

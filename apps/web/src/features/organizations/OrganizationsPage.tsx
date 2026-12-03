import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Building2} from 'lucide-react';
import {privateApi,PrivateApiError} from '../../auth/privateApi.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {VerificationPanel,verificationAvailable} from './VerificationPanel.tsx';
import {verificationCopy} from './verificationCopy.ts';
import {organizationCopy} from './copy.ts';
import './organizations.css';

type Company={id:string;name:string;summary:string;verification:'verified'|'unverified';role:'owner'|'representative'};
type Invitation={id:string;companyId:string;companyName:string;recipient:string;direction:'sent'|'received';state:'pending'|'active'|'declined'|'revoked'};
type Model={accountReference:string;companies:Company[];invitations:Invitation[]};
const route='/api/v1/organizations';
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const organizationsAvailable=import.meta.env.VITE_EVOLVE_ORGANIZATIONS_ENABLED==='true';
export function OrganizationsPage({session,locale}:{session:WebSession;locale:Locale}){
 const c=organizationCopy(locale), common=draftCopy(locale);
 if(session.state==='loading')return <p role="status">{common.loading}</p>;
 if(session.state!=='signedIn')return <section className="destination"><h1>{c.title}</h1>
  {session.state==='off'?<p>{common.unavailable}</p>:<Link className="ui-pill" to="/signin" state={{next:'/organizations'}}>{common.signIn}</Link>}</section>;
 return <SignedOrganizations key={session.session.user.id} user={session.session.user.id} locale={locale}/>;
}
function SignedOrganizations({user,locale}:{user:string;locale:Locale}){
 const c=organizationCopy(locale),v=verificationCopy(locale),common=draftCopy(locale);
 const [data,setData]=useState<Model|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [editor,setEditor]=useState<string|null>(null),[invite,setInvite]=useState<string|null>(null),[recipient,setRecipient]=useState('');
 const [name,setName]=useState(''),[summary,setSummary]=useState('');
 const current=useRef<AbortController|null>(null);
 const load=(signal:AbortSignal)=>privateApi<Model>(route,user,{signal});
 useEffect(()=>{
  setBusy(false);
  const controller=new AbortController();
  privateApi<Model>(route,user,{signal:controller.signal}).then(state=>{if(!controller.signal.aborted)setData(state);})
   .catch(e=>{if(!controller.signal.aborted)setError(e instanceof PrivateApiError&&e.status===401?common.expired:common.fail);});
  return ()=>{controller.abort();current.current?.abort();current.current=null;};
 },[user,common.expired,common.fail]);
 async function mutate(path:string,method:'POST'|'PATCH',payload:unknown,success?:()=>void){
  if(current.current)return;
  const controller=new AbortController();current.current=controller;setBusy(true);setError('');
  try{
   await privateApi(route+path,user,{method,signal:controller.signal,body:JSON.stringify(payload)});
   const next=await load(controller.signal);
   if(!controller.signal.aborted){setData(next);success?.();}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof PrivateApiError&&e.status===401?common.expired:common.fail);}
  finally{if(!controller.signal.aborted){current.current=null;setBusy(false);}}
 }
 function open(company?:Company){setInvite(null);setName(company?.name??'');setSummary(company?.summary??'');setEditor(company?.id??'new');}
 return <section className="destination org-workspace">
  <header className="org-hero">
   <span className="org-icon"><Building2 size={24} aria-hidden/></span>
   <div><h1>{c.title}</h1><p>{c.intro}</p></div>
   {data&&editor===null&&<button type="button" className="ui-pill" data-tone="teal" disabled={busy} onClick={()=>open()}>{c.create}</button>}
  </header>
  {error&&<p role="alert">{error}</p>}
  {!data&&!error&&<p role="status">{common.loading}</p>}
  {data&&<>
   <p className="org-reference">{c.reference}: <bdi dir="ltr">{data.accountReference}</bdi></p>
   {editor!==null&&<form className="draft-form org-panel" onSubmit={e=>{
    e.preventDefault();const creating=editor==='new';void mutate(creating?'/companies':'/companies/'+editor,creating?'POST':'PATCH',{name,summary},()=>setEditor(null));
   }}>
    <label>{c.name}<input required maxLength={100} dir="auto" value={name} readOnly={data.companies.some(x=>x.id===editor&&x.verification==='verified')} onChange={e=>setName(e.target.value)}/></label>
    <label>{c.summary}<textarea maxLength={500} rows={3} dir="auto" value={summary} onChange={e=>setSummary(e.target.value)}/></label>
    <div className="org-actions"><button className="ui-pill" data-tone="teal" disabled={busy||!name.trim()}>{editor==='new'?c.create:c.save}</button>
     <button className="ui-pill" type="button" disabled={busy} onClick={()=>setEditor(null)}>{c.cancel}</button></div>
   </form>}
   {!data.companies.length&&editor===null&&<p className="org-panel">{c.empty}</p>}
   <ul className="org-list">{data.companies.map(company=><li className="org-panel" key={company.id}>
    <h2><bdi>{company.name}</bdi></h2><p className="org-meta">{company.verification==='verified'?v.verified:c.private} · {c[company.role]}</p>
    {company.verification==='verified'&&<p className="org-reference">{c.companyReference}: <bdi dir="ltr">{company.id}</bdi></p>}
    {company.summary&&<p dir="auto">{company.summary}</p>}
    {company.role==='owner'&&<div className="org-actions">
     <button className="ui-pill" type="button" disabled={busy} onClick={()=>open(company)}>{c.edit}</button>
     <button className="ui-pill" type="button" disabled={busy} onClick={()=>{setEditor(null);setInvite(company.id);setRecipient('');}}>{c.invite}</button>
    </div>}
    {invite===company.id&&<form className="draft-form" onSubmit={e=>{
     e.preventDefault();void mutate('/invites','POST',{companyId:company.id,recipient:recipient.trim()},()=>setInvite(null));
    }}>
     <label>{c.reference}<input required dir="ltr" maxLength={36} value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
     <div className="org-actions">
      <button className="ui-pill" data-tone="teal" disabled={busy||!uuid.test(recipient.trim())}>{c.invite}</button>
      <button className="ui-pill" type="button" disabled={busy} onClick={()=>setInvite(null)}>{c.cancel}</button>
     </div>
    </form>}
   </li>)}</ul>
   {verificationAvailable&&<VerificationPanel user={user} locale={locale} companies={data.companies} refresh={async signal=>{const next=await load(signal);if(!signal.aborted)setData(next);}}/>}
   {data.invitations.length>0&&<section><h2>{c.invitations}</h2><ul className="org-list">{data.invitations.map(row=><li className="org-panel" key={row.id}>
    <h3><bdi>{row.companyName}</bdi></h3><p className="org-meta">{c[row.direction]} · {c[row.state]}</p>
    {row.direction==='sent'&&<bdi className="org-reference">{row.recipient}</bdi>}
    <div className="org-actions">
     {row.direction==='received'&&row.state==='pending'&&<>
      <button className="ui-pill" data-tone="teal" disabled={busy} onClick={()=>void mutate('/invites/'+row.id,'PATCH',{action:'accept'})}>{c.accept}</button>
      <button className="ui-pill" disabled={busy} onClick={()=>void mutate('/invites/'+row.id,'PATCH',{action:'decline'})}>{c.decline}</button></>}
     {row.direction==='sent'&&(row.state==='pending'||row.state==='active')&&<button className="ui-pill" data-tone="coral" disabled={busy}
      onClick={()=>void mutate('/invites/'+row.id,'PATCH',{action:'revoke'})}>{c.revoke}</button>}
    </div>
   </li>)}</ul></section>}
  </>}
 </section>;
}

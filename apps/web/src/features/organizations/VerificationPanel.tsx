import {useEffect,useId,useRef,useState} from 'react';
import type {Locale} from '../../localization/locales.ts';
import {privateApi} from '../../auth/privateApi.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {organizationCopy} from './copy.ts';
import {registryUrlHelp,representationCopy,verificationCopy} from './verificationCopy.ts';

const base='/api/v1/organizations/verification';
type Kind='approve'|'reject'|'revoke';
type Case={id:string;companyId:string;legalName:string;jurisdiction:string;registryReference:string;registryUrl:string;state:'pending'|'approved'|'rejected'|'revoked'};
type Overview={canReview:boolean;cases:Case[]};
type Company={id:string;name:string;role:'owner'|'representative';verification:'verified'|'unverified'};
export const verificationAvailable=import.meta.env.VITE_EVOLVE_ORGANIZATION_VERIFICATION_ENABLED==='true';
export function VerificationPanel({user,locale,companies,refresh}:{user:string;locale:Locale;companies:Company[];refresh:(signal:AbortSignal)=>Promise<unknown>}){
 const registryHelpId=useId(),registryHelp=registryUrlHelp(locale);
 const v=verificationCopy(locale),c=organizationCopy(locale),common=draftCopy(locale);
 const [methodLabel,contactLabel,domainLabel,referenceLabel]=representationCopy(locale);
 const [model,setModel]=useState<Overview|null>(null),[queue,setQueue]=useState<Case[]>([]);
 const [company,setCompany]=useState(''),[jurisdiction,setJurisdiction]=useState(''),[registryReference,setRegistryReference]=useState(''),[registryUrl,setRegistryUrl]=useState('');
 const [decision,setDecision]=useState<{id:string;action:Kind}|null>(null),[reason,setReason]=useState('');
 const [authorityMethod,setAuthorityMethod]=useState(''),[authorityReference,setAuthorityReference]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const pending=useRef<AbortController|null>(null);
 async function fetchCases(signal:AbortSignal,account=user){
  const data=await privateApi<Overview>(base,account,{signal});
  const list=data.canReview?await privateApi<Case[]>(base+'/review',account,{signal}):[];
  if(!signal.aborted){setModel(data);setQueue(list);}
 }
 useEffect(()=>{
  const ctl=new AbortController();
  void fetchCases(ctl.signal,user).catch(()=>{if(!ctl.signal.aborted)setError(true);});
  return ()=>{ctl.abort();pending.current?.abort();};
 },[user]);
 async function run(path:string,method:'POST'|'PATCH',value:unknown,done:()=>void){
  if(pending.current)return;
  const ctl=new AbortController();pending.current=ctl;setBusy(true);setError(false);
  try{
   await privateApi(base+path,user,{method,signal:ctl.signal,body:JSON.stringify(value)});
   await Promise.all([fetchCases(ctl.signal),refresh(ctl.signal)]);
   if(!ctl.signal.aborted)done();
  }catch{if(!ctl.signal.aborted)setError(true);}
  finally{if(!ctl.signal.aborted){pending.current=null;setBusy(false);}}
 }
 const own=companies.filter(x=>x.role==='owner'&&x.verification==='unverified'&&!model?.cases.some(k=>k.state==='pending'&&k.companyId===x.id));
 const state={pending:c.pending,approved:v.verified,rejected:c.declined,revoked:c.revoked};
 const options=(item:Case):Kind[]=>item.state==='pending'?['approve','reject']:item.state==='approved'?['revoke']:[];
 return <section className="org-panel">
  <h2>{v.heading}</h2>
  {error&&<p role="alert">{common.fail}</p>}
  {!model&&!error&&<p role="status">{common.loading}</p>}
  {model&&own.length>0&&<form className="draft-form" onSubmit={e=>{
   e.preventDefault();void run('','POST',{companyId:company,jurisdiction,registryReference,registryUrl},()=>{setCompany('');setJurisdiction('');setRegistryReference('');setRegistryUrl('');});
  }}>
   <label>{c.name}<select required value={company} onChange={e=>setCompany(e.target.value)}><option value="">{c.name}</option>
    {own.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
   <label>{v.registryCountry}<input required maxLength={2} minLength={2} pattern="[A-Za-z]{2}" dir="ltr" value={jurisdiction} onChange={e=>setJurisdiction(e.target.value)}/></label>
   <label>{v.registryReference}<input required maxLength={100} minLength={2} dir="auto" value={registryReference} onChange={e=>setRegistryReference(e.target.value)}/></label>
   <label>{v.registryUrl}<input required maxLength={500} type="url" dir="ltr" pattern="[^#]+" aria-describedby={registryHelpId} title={registryHelp} value={registryUrl} onChange={e=>setRegistryUrl(e.target.value)}/></label>
   <small id={registryHelpId} className="org-reference">{registryHelp}</small>
   <button className="ui-pill" data-tone="teal" disabled={busy||!own.some(x=>x.id===company)}>{v.submit}</button>
  </form>}
  <ul className="org-list">{model?.cases.map(x=><li key={x.id}><bdi>{x.legalName}</bdi> · {state[x.state]}</li>)}</ul>
  {model?.canReview&&<section><h3>{v.review}</h3><p>{v.notice}</p>
   <ul className="org-list">{queue.map(x=><li className="org-panel" key={x.id}>
    <strong><bdi>{x.legalName}</bdi></strong><p><bdi>{x.jurisdiction}</bdi> · <bdi>{x.registryReference}</bdi> · {state[x.state]}</p>
    <p><bdi>{x.registryUrl}</bdi></p>
    {decision?.id===x.id?<form className="draft-form" onSubmit={e=>{
     e.preventDefault();void run('/review/'+x.id,'PATCH',{action:decision.action,reason,...(decision.action==='approve'?{authorityMethod,authorityReference}:{})},()=>{setDecision(null);setReason('');});
    }}>
     <label>{v.reason}<textarea required minLength={8} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} dir="auto"/></label>
     {decision.action==='approve'&&<>
      <label>{methodLabel}<select required value={authorityMethod} onChange={e=>setAuthorityMethod(e.target.value)}><option value="">{methodLabel}</option>
       <option value="official_company_contact">{contactLabel}</option><option value="independent_official_domain">{domainLabel}</option></select></label>
      <label>{referenceLabel}<textarea required minLength={12} maxLength={300} dir="auto" value={authorityReference} onChange={e=>setAuthorityReference(e.target.value)}/></label>
     </>}
     <div className="org-actions"><button className="ui-pill" disabled={busy||reason.trim().length<8||(decision.action==='approve'&&(!authorityMethod||authorityReference.trim().length<12))}>{v[decision.action]}</button>
      <button type="button" className="ui-pill" onClick={()=>setDecision(null)} disabled={busy}>{c.cancel}</button></div>
    </form>:<div className="org-actions">
     {options(x).map(action=><button key={action} type="button" className="ui-pill" disabled={busy}
      onClick={()=>{setReason('');setAuthorityMethod('');setAuthorityReference('');setDecision({id:x.id,action});}}>{v[action]}</button>)}
    </div>}
   </li>)}</ul>
  </section>}
 </section>;
}

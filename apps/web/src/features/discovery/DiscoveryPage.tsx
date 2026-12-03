import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import type {WebSession} from '../../auth/useWebSession.ts';
import {PrivateApiError,privateApi} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftApi,type Draft} from '../drafts/draftApi.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {discoveryCopy} from './copy.ts';

const root='/api/v1/discovery',uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const categories=['software','design','games','education','other'] as const,stages=['concept','prototype','ready'] as const;
type Category=typeof categories[number];type Stage=typeof stages[number];
type TeaserFields={title:string;summary:string;category:Category;stage:Stage};
type Teaser=TeaserFields&{id:string};
type OwnTeaser=Teaser&{projectId:string;organizationId:string;withdrawn:boolean};
type Organization={id:string;name:string;verification:'unverified'|'verified'};
export const permissionedDiscoveryAvailable=import.meta.env.VITE_EVOLVE_DISCOVERY_ENABLED==='true';

function TeaserCard({teaser,copy}:{teaser:TeaserFields;copy:ReturnType<typeof discoveryCopy>}){
 return <>
  <h2 dir="auto">{teaser.title}</h2>
  <p dir="auto">{teaser.summary}</p>
  <small>{copy[teaser.category]} · {copy[teaser.stage]}</small>
 </>;
}

export function DiscoveryPage({session,locale}:{session:WebSession;locale:Locale}){
 const c=discoveryCopy(locale),common=draftCopy(locale);
 if(session.state==='loading')return <p role="status">{common.loading}</p>;
 if(session.state!=='signedIn')return <section className="destination"><h1>{c.heading}</h1>
  {session.state==='off'?<p>{common.unavailable}</p>:<Link className="ui-pill" to="/signin" state={{next:'/explore'}}>{common.signIn}</Link>}</section>;
 return <SignedDiscovery key={session.session.user.id} user={session.session.user.id} locale={locale}/>;
}
function SignedDiscovery({user,locale}:{user:string;locale:Locale}){
 const c=discoveryCopy(locale),common=draftCopy(locale);
 const [own,setOwn]=useState<OwnTeaser[]|null>(null),[drafts,setDrafts]=useState<Draft[]>([]),[cursor,setCursor]=useState<string|null>(null),[orgs,setOrgs]=useState<Organization[]>([]);
 const [mode,setMode]=useState<'creator'|'review'>('creator');
 const [projectId,setProject]=useState(''),[organizationId,setOrg]=useState(''),[title,setTitle]=useState('');
 const [summary,setSummary]=useState(''),[category,setCategory]=useState<Category>('software'),[stage,setStage]=useState<Stage>('concept'),[consent,setConsent]=useState(false);
 const [viewer,setViewer]=useState(''),[filter,setFilter]=useState(''),[rows,setRows]=useState<Teaser[]|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState<'request'|'shareUnavailable'|null>(null);
 const current=useRef<AbortController|null>(null);
 useEffect(()=>{
  const ctl=new AbortController();
  Promise.all([privateApi<OwnTeaser[]>(root+'/mine',user,{signal:ctl.signal}),draftApi.list(user,null,ctl.signal),
   privateApi<{companies:Organization[]}>('/api/v1/organizations',user,{signal:ctl.signal})])
   .then(([mine,page,data])=>{if(!ctl.signal.aborted){setOwn(mine);setDrafts(page.items);setCursor(page.nextCursor);setOrgs(data.companies.filter(x=>x.verification==='verified'));}})
   .catch(()=>{if(!ctl.signal.aborted)setError('request');});
  return ()=>{ctl.abort();current.current?.abort();};
 },[user]);
 useEffect(()=>{
  const hide=()=>{if(document.visibilityState!=='visible'){current.current?.abort();current.current=null;setBusy(false);setRows(null);}};
  document.addEventListener('visibilitychange',hide);
  return ()=>document.removeEventListener('visibilitychange',hide);
 },[]);
 const teaser={title:title.trim(),summary:summary.trim(),category,stage};
 const previewReady=Boolean(teaser.title&&teaser.summary);
 const valid=drafts.some(d=>d.id===projectId&&d.state==='draft')&&uuid.test(organizationId.trim())&&previewReady&&consent;
 async function run(fn:(signal:AbortSignal)=>Promise<void>){
  if(current.current)return;
  const ctl=new AbortController();current.current=ctl;setBusy(true);setError(null);
  try{await fn(ctl.signal);}catch{if(!ctl.signal.aborted)setError('request');}
  finally{if(current.current===ctl){current.current=null;setBusy(false);}}
 }
 function changeMode(m:'creator'|'review'){setMode(m);setRows(null);setError(null);}
 async function refreshOwn(signal:AbortSignal){
  const next=await privateApi<OwnTeaser[]>(root+'/mine',user,{signal});if(!signal.aborted)setOwn(next);
 }
 return <section className="destination">
  <h1>{c.heading}</h1>
  <div className="section-switch">
   <button type="button" className="ui-pill" aria-pressed={mode==='creator'} onClick={()=>changeMode('creator')} disabled={busy}>{c.sharing}</button>
   <button type="button" className="ui-pill" aria-pressed={mode==='review'} onClick={()=>changeMode('review')} disabled={busy}>{c.review}</button>
  </div>
  {error&&<p role="alert">{error==='shareUnavailable'?c.shareUnavailable:common.fail}</p>}{own===null&&!error&&<p role="status">{common.loading}</p>}
  {mode==='creator'&&own!==null&&<>
   <form className="draft-form" onSubmit={e=>{e.preventDefault();if(!valid)return;void run(async signal=>{
    try{
     await privateApi(root+'/teasers',user,{signal,method:'POST',body:JSON.stringify({projectId,organizationId:organizationId.trim(),...teaser,consent:true})});
    }catch(reason){
     if(!signal.aborted&&reason instanceof PrivateApiError&&reason.status===404){
      setConsent(false);setError('shareUnavailable');return;
     }
     throw reason;
    }
    await refreshOwn(signal);if(!signal.aborted){setTitle('');setSummary('');setConsent(false);}
   });}}>
    <label>{c.project}<select required value={projectId} onChange={e=>{setProject(e.target.value);setConsent(false);}}>
     <option value="">{c.project}</option>{drafts.filter(d=>d.state==='draft').map(d=><option value={d.id} key={d.id}>{d.title}</option>)}
    </select></label>
    {cursor&&<button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
     const d=await draftApi.list(user,cursor,signal);
     if(!signal.aborted){setDrafts(prev=>[...new Map([...prev,...d.items].map(item=>[item.id,item])).values()]);setCursor(d.nextCursor);}
    })}>{common.more}</button>}
    <label>{c.org}<input required dir="ltr" aria-describedby="discovery-company-reference-hint" maxLength={36} value={organizationId} onChange={e=>{setOrg(e.target.value);setConsent(false);}}/></label>
    <p id="discovery-company-reference-hint">{c.companyHint}</p>
    <label>{c.title}<input required dir="auto" maxLength={100} value={title} onChange={e=>{setTitle(e.target.value);setConsent(false);}}/></label>
    <label>{c.summary}<textarea required maxLength={450} dir="auto" value={summary} onChange={e=>{setSummary(e.target.value);setConsent(false);}}/></label>
    <label>{c.category}<select value={category} onChange={e=>{setCategory(e.target.value as Category);setConsent(false);}}>{categories.map(key=><option value={key} key={key}>{c[key]}</option>)}</select></label>
    <label>{c.stage}<select value={stage} onChange={e=>{setStage(e.target.value as Stage);setConsent(false);}}>{stages.map(key=><option value={key} key={key}>{c[key]}</option>)}</select></label>
    {previewReady&&<section aria-label={c.preview} className="forge-versions">
     <div><p>{c.preview}</p><TeaserCard teaser={teaser} copy={c}/></div>
    </section>}
    <label className="passport-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{c.consent}</label>
    <button type="submit" className="ui-pill" data-tone="teal" disabled={busy||!valid}>{c.publish}</button>
   </form>
   <ul className="forge-versions">{own.map(x=><li key={x.id}><strong dir="auto">{x.title}</strong><p dir="auto">{x.summary}</p>
    <bdi>{x.organizationId}</bdi>{' '}{x.withdrawn?c.withdrawn:<button type="button" className="ui-pill" disabled={busy} onClick={()=>void run(async signal=>{
     await privateApi(root+'/teasers/'+x.id,user,{signal,method:'DELETE'});await refreshOwn(signal);
    })}>{c.withdraw}</button>}
   </li>)}</ul>
  </>}
  {mode==='review'&&<>
   {own!==null&&!orgs.length&&<p role="status">{c.noCompany}</p>}
   {orgs.length>0&&<form className="draft-form" onSubmit={e=>{e.preventDefault();if(!viewer)return;setRows(null);void run(async signal=>{
    const q=new URLSearchParams({organization:viewer});if(filter)q.set('category',filter);
    const result=await privateApi<Teaser[]>(root+'/review?'+q.toString(),user,{signal});
    if(!signal.aborted)setRows(result);
   });}}>
    <label>{c.org}<select required value={viewer} onChange={e=>{setViewer(e.target.value);setRows(null);}}>
     <option value="">{c.org}</option>{orgs.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
    <label>{c.category}<select value={filter} onChange={e=>{setFilter(e.target.value);setRows(null);}}>
     <option value="">{c.all}</option>{categories.map(key=><option value={key} key={key}>{c[key]}</option>)}</select></label>
    <button type="submit" className="ui-pill" data-tone="teal" disabled={busy||!viewer}>{c.search}</button>
   </form>}
   {rows?.length===0&&<p role="status">{c.empty}</p>}
   <ul className="forge-versions">{rows?.map(t=><li key={t.id}><TeaserCard teaser={t} copy={c}/></li>)}</ul>
  </>}
 </section>;
}

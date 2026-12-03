import {useEffect,useRef,useState} from 'react';
import {privateApi,PrivateApiError} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {passportControls} from './copy.ts';
import {professionalDetailsCopy} from './professionalDetailsCopy.ts';
import './professionalDetails.css';

const path='/api/v1/passport/details';
const options=['open','limited','not_available'] as const;
type Availability=typeof options[number];
type Details={about:string;skills:string[];portfolio:string[];availability:Availability|null};
const lines=(value:string)=>value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);

export function ProfessionalDetailsEditor({user,locale}:{user:string;locale:Locale}){
 const c=professionalDetailsCopy(locale),common=draftCopy(locale),controls=passportControls(locale);
 const [mode,setMode]=useState<'checking'|'ready'|'off'|'error'>('checking');
 const [saved,setSaved]=useState<Details|null>(null);
 const [about,setAbout]=useState(''),[skills,setSkills]=useState(''),[portfolio,setPortfolio]=useState(''),[availability,setAvailability]=useState<Availability|null>(null);
 const [notice,setNotice]=useState<'saved'|'invalid'|'error'|null>(null),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0);
 const pending=useRef<AbortController|null>(null);
 function assign(data:Details|null){
  setSaved(data);setAbout(data?.about??'');setSkills(data?.skills.join('\n')??'');
  setPortfolio(data?.portfolio.join('\n')??'');setAvailability(data?.availability??null);
 }
 useEffect(()=>{
  const ctl=new AbortController();
  void privateApi<Details|null>(path,user,{signal:ctl.signal}).then(result=>{
   if(!ctl.signal.aborted){assign(result);setMode('ready');}
  }).catch(error=>{
   if(!ctl.signal.aborted)setMode(error instanceof PrivateApiError&&[404,503].includes(error.status)?'off':'error');
  });
  return ()=>{ctl.abort();pending.current?.abort();};
 },[user,attempt]);
 async function save(){
  if(pending.current)return;
  const ctl=new AbortController();pending.current=ctl;setBusy(true);setNotice(null);
  try{
   const payload={about,skills:lines(skills),portfolio:lines(portfolio),availability};
   const result=await privateApi<Details>(path,user,{method:'POST',signal:ctl.signal,body:JSON.stringify(payload)});
   if(!ctl.signal.aborted){assign(result);setNotice('saved');}
  }catch(error){
   if(!ctl.signal.aborted)setNotice(error instanceof PrivateApiError&&[400,413].includes(error.status)?'invalid':'error');
  }finally{if(!ctl.signal.aborted){pending.current=null;setBusy(false);}}
 }
 if(mode==='off'||mode==='checking')return null;
 return <section className="forge-panel professional-details" aria-label={c.heading}>
  <h2>{c.heading}</h2><p>{c.privateNote}</p>
  {mode==='error'?<><p role="alert">{common.fail}</p><button type="button" className="ui-pill" onClick={()=>{setMode('checking');setAttempt(v=>v+1);}}>{common.reload}</button></>:<>
   <form className="draft-form" onSubmit={event=>{event.preventDefault();void save();}}>
    <label>{c.about}<textarea dir="auto" rows={4} value={about} disabled={busy} onChange={e=>setAbout(e.target.value)}/></label>
    <label>{c.skills}<textarea dir="auto" rows={3} value={skills} disabled={busy} onChange={e=>setSkills(e.target.value)}/></label>
    <label>{c.portfolio}<textarea dir="ltr" rows={3} value={portfolio} disabled={busy} onChange={e=>setPortfolio(e.target.value)}/></label>
    <label>{c.availability}<select value={availability??''} disabled={busy} onChange={e=>setAvailability(options.find(x=>x===e.target.value)??null)}>
     <option value="">{c.unspecified}</option>{options.map(x=><option key={x} value={x}>{c[x]}</option>)}
    </select></label>
    <button type="submit" className="ui-pill" disabled={busy}>{busy?common.saving:controls.save}</button>
   </form>
   {notice==='saved'?<p role="status">{c.saved}</p>:notice&&<p role="alert">{notice==='invalid'?c.invalid:common.fail}</p>}
   {saved&&(saved.about||saved.skills.length>0||saved.portfolio.length>0||saved.availability)&&<section>
    <h3>{c.preview}</h3>
    {saved.about&&<p className="professional-about" dir="auto">{saved.about}</p>}
    {saved.availability&&<p>{c[saved.availability]}</p>}
    {!!saved.skills.length&&<ul className="professional-skills">{saved.skills.map(x=><li key={x}><bdi>{x}</bdi></li>)}</ul>}
    {!!saved.portfolio.length&&<ul className="professional-links">{saved.portfolio.map(x=><li key={x}><bdi dir="ltr">{x}</bdi></li>)}</ul>}
   </section>}
  </>}
 </section>;
}

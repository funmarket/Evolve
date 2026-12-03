import {useEffect,useRef,useState} from 'react';
import type {Locale} from '../../localization/locales.ts';
import {closeReasons,draftApi,type CloseReason,type Draft,type Transition} from './draftApi.ts';
import {draftCopy} from './draftCopy.ts';
import {forgeCopy} from './forgeCopy.ts';

export function ForgeLifecycle({draft,userId,locale,busy,transition}:{
  draft:Draft;userId:string;locale:Locale;busy:boolean;transition:(action:Transition)=>void;
}){
  const c=forgeCopy(locale), auth=draftCopy(locale);
  const [pending,setPending]=useState<Transition['action']|null>(null);
  const [reason,setReason]=useState<CloseReason>('withdrawn');
  const [versions,setVersions]=useState<Draft[]>([]);
  const [before,setBefore]=useState<number|null>(null);
  const [requested,setRequested]=useState(false);
  const [failed,setFailed]=useState(false);
  const [loading,setLoading]=useState(false);
  const inFlight=useRef<AbortController|null>(null);
  useEffect(()=>()=>inFlight.current?.abort(),[]);

  async function load(cursor:number|null){
    if(inFlight.current) return;
    const controller=new AbortController();
    inFlight.current=controller;setRequested(true);setFailed(false);setLoading(true);
    try {
      const data=await draftApi.versions(draft.id,userId,cursor,controller.signal);
      if (!controller.signal.aborted) {
        setVersions(current=>cursor?[...current,...data.items]:data.items);
        setBefore(data.nextBefore);
      }
    }catch{if(!controller.signal.aborted)setFailed(true);}
    finally{if(!controller.signal.aborted){inFlight.current=null;setLoading(false);}}
  }

  return <section className="forge-lifecycle">
    <p role="status">{c[draft.state]} · {c.revision} {draft.revision}{draft.closeReason?' · '+c[draft.closeReason]:''}</p>
    {draft.state!=='archived' && !pending && <div className="forge-actions">
      {draft.state==='draft'&&<button className="ui-pill" type="button" disabled={busy} onClick={()=>setPending('close')}>{c.close}</button>}
      <button className="ui-pill" type="button" disabled={busy} onClick={()=>setPending('archive')}>{c.archive}</button>
    </div>}
    {pending && <form className="forge-panel" onSubmit={e=>{
      e.preventDefault();
      transition(pending==='close'?{action:'close',reason}:{action:'archive'});
      setPending(null);
    }}>
      <p>{pending==='close'?c.closeNote:c.archiveNote}</p>
      {pending==='close' && <label>{c.reason}<select value={reason} onChange={e=>{
        const selected=closeReasons.find(r=>r===e.target.value);if(selected)setReason(selected);
      }}>{closeReasons.map(r=><option key={r} value={r}>{c[r]}</option>)}</select></label>}
      <div className="forge-actions"><button type="submit" className="ui-pill" disabled={busy}>{c.confirm}</button>
        <button type="button" className="ui-pill" onClick={()=>setPending(null)}>{c.cancel}</button></div>
    </form>}
    <details onToggle={e=>{if(e.currentTarget.open&&!requested)void load(null);}}>
      <summary>{c.history}</summary>
      {loading&&<p role="status">{auth.loading}</p>}
      {failed&&<p role="alert">{auth.fail} <button type="button" className="ui-pill" onClick={()=>void load(versions.length?before:null)}>{auth.reload}</button></p>}
      {versions.length>0&&<ol className="forge-versions">{versions.map(version=><li key={version.revision}>
        <details><summary>{c.revision} {version.revision} · {c[version.state]} · <bdi>{version.title}</bdi></summary>
          <time dateTime={version.updatedAt}>{new Date(version.updatedAt).toLocaleString(locale)}</time>
          {version.closeReason&&<p>{c[version.closeReason]}</p>}
          {version.summary&&<p dir="auto">{version.summary}</p>}
          {version.objectives?.length>0 && <ul>{version.objectives.map((o,i)=><li key={i} dir="auto">{o.label}{o.done?' ✓':''}</li>)}</ul>}
          {version.team?.length>0 && <ul>{version.team.map((m,i)=><li key={i} dir="auto">{m.name} · {m.role}</li>)}</ul>}
        </details>
      </li>)}</ol>}
      {before!==null&&!failed&&<button type="button" className="ui-pill" disabled={loading} onClick={()=>void load(before)}>{auth.more}</button>}
    </details>
  </section>;
}

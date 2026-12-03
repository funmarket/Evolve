import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import {messages} from '../../localization/messages.ts';
import type { Locale } from '../../localization/locales.ts';
import { draftApi, DraftApiError, type Draft, type Objective, type TeamPlaceholder, type Transition } from './draftApi.ts';
import {OriginPanel} from '../origin/OriginPanel.tsx';
import {ForgeFields} from './ForgeFields.tsx';
import {ForgeLifecycle} from './ForgeLifecycle.tsx';
import {forgeCopy} from './forgeCopy.ts';
import './forge.css';
import { draftCopy } from './draftCopy.ts';
import { supabase } from '../../auth/supabase.ts';

type ErrorKey = 'fail'|'notFound'|'conflict'|'expired';
function errorKey(error: unknown): ErrorKey {
  if (error instanceof DraftApiError) {
    if (error.status===401) return 'expired';
    if (error.status===404) return 'notFound';
    if (error.status===409) return 'conflict';
  }
  return 'fail';
}

export function DraftEditor({ locale, userId, id }: { locale: Locale; userId: string; id?: string }) {
  const c = draftCopy(locale), forge=forgeCopy(locale);
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft|null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [objectives,setObjectives]=useState<Objective[]>([]);
  const [team,setTeam]=useState<TeamPlaceholder[]>([]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<ErrorKey|null>(null);
  const [reload, setReload] = useState(0);
  const saveController = useRef<AbortController|null>(null);

  useEffect(() => () => saveController.current?.abort(), []);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void draftApi.get(id,userId,controller.signal).then(result=>{
      if (controller.signal.aborted) return;
      setDraft(result);setTitle(result.title);setSummary(result.summary??'');setObjectives(result.objectives??[]);setTeam(result.team??[]);setError(null);
    }).catch(x=>{if(!controller.signal.aborted)setError(errorKey(x));})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return () => controller.abort();
  }, [id,userId,reload]);

  async function changeLifecycle(action:Transition) {
    if (!draft || saveController.current || error) return;
    const controller=new AbortController();saveController.current=controller;
    setSaving(true);setSaved(false);
    try{
      const result=await draftApi.transition(draft,action,userId,controller.signal);
      if(!controller.signal.aborted){
        setDraft(result);setTitle(result.title);setSummary(result.summary??'');
        setObjectives(result.objectives??[]);setTeam(result.team??[]);
      }
    }catch(x){if(!controller.signal.aborted)setError(errorKey(x));}
    finally{if(!controller.signal.aborted){saveController.current=null;setSaving(false);}}
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveController.current || (id&&!draft) || (draft&&draft.state!=='draft') || error==='conflict') return;
    setError(null);setSaving(true);setSaved(false);
    const controller = new AbortController();
    saveController.current = controller;
    const fields = { title: title.trim(), summary: summary.trim() || null, objectives, team };
    try {
      const result = draft ? await draftApi.save(draft,fields,userId,controller.signal)
        : await draftApi.create(fields,userId,controller.signal);
      if (controller.signal.aborted) return;
      if (!id) navigate('/drafts/'+result.id,{replace:true});
      else {
        setDraft(result);setTitle(result.title);setSummary(result.summary??'');setObjectives(result.objectives??[]);setTeam(result.team??[]);setSaved(true);
      }
    } catch(x) { if(!controller.signal.aborted)setError(errorKey(x)); }
    finally { if(!controller.signal.aborted){saveController.current=null;setSaving(false);} }
  }

  return <section className="destination draft-screen">
    <div className="destination-heading"><Link className="draft-back" to="/drafts">{c.drafts}</Link>
      <h1>{id ? (draft?.title ?? c.drafts) : c.newDraft}</h1>
      <p className="draft-private"><LockKeyhole size={17} aria-hidden/>{c.privateNote}</p>
    </div>
    {loading && <p role="status">{c.loading}</p>}
    {error && <p role="alert">{c[error]}</p>}
    {error==='conflict' && <button type="button" className="ui-pill" onClick={()=>{setLoading(true);setReload(n=>n+1);}}>{c.reload}</button>}
    {error==='expired' && <button type="button" className="ui-pill" onClick={()=>{void supabase?.auth.signOut({scope:'local'});}}>{c.signOut}</button>}
    {!loading && (!id || draft) && error!=='expired' && (!draft || draft.state==='draft') && <form className="draft-form" onSubmit={save}>
      <label htmlFor="draft-title">{c.title}</label>
      <input id="draft-title" required maxLength={120} dir="auto" value={title}
        disabled={saving} onChange={e=>{setTitle(e.target.value);setSaved(false);}}/>
      <label htmlFor="draft-summary">{c.summary}</label>
      <textarea id="draft-summary" rows={6} maxLength={2000} dir="auto" value={summary}
        disabled={saving} onChange={e=>{setSummary(e.target.value);setSaved(false);}}/>
      <ForgeFields copy={forge} objectives={objectives} setObjectives={setObjectives} team={team} setTeam={setTeam} disabled={saving}/>
      <button className="ui-pill" data-tone="violet" disabled={saving||!title.trim()||error==='conflict'} type="submit">
        <LockKeyhole size={17} aria-hidden/>{saving?c.saving:c.save}
      </button>
      {saved && <p role="status">{c.saved}</p>}
    </form>}
    {!loading && draft && draft.state!=='draft' && <div className="forge-panel"><p>{forge.readOnly}</p>
      {draft.summary&&<p dir="auto">{draft.summary}</p>}
    </div>}
    {!loading&&draft&&error!=='expired'&&<ForgeLifecycle key={draft.revision} draft={draft} userId={userId} locale={locale}
      busy={saving||Boolean(error)||title!==draft.title||summary!==(draft.summary??'')||
        JSON.stringify(objectives)!==JSON.stringify(draft.objectives??[])||JSON.stringify(team)!==JSON.stringify(draft.team??[])}
      transition={action=>void changeLifecycle(action)}/>}
    {!loading&&draft?.closeReason&&error!=='expired'&&<Link className="ui-pill" to="/profile" state={{closedProject:draft.id}}>{messages[locale].profile}</Link>}
    {!loading&&draft&&error!=='expired'&&<OriginPanel project={draft.id} user={userId} locale={locale}/>}
  </section>;
}

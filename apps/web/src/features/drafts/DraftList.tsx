import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LockKeyhole, Plus } from 'lucide-react';
import type { Locale } from '../../localization/locales.ts';
import { draftApi, DraftApiError, type Draft } from './draftApi.ts';
import {OriginInbox} from '../origin/OriginInbox.tsx';
import {forgeCopy} from './forgeCopy.ts';
import { draftCopy } from './draftCopy.ts';
import { supabase } from '../../auth/supabase.ts';

export function DraftList({ locale,userId }:{ locale:Locale; userId:string }) {
  const c = draftCopy(locale), forge=forgeCopy(locale);
  const [items,setItems] = useState<Draft[]>([]);
  const [cursor,setCursor] = useState<string|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState<'expired'|'fail'|null>(null);
  const more = useRef<AbortController|null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void draftApi.list(userId,null,controller.signal).then(data=>{
      if (!controller.signal.aborted) {setItems(data.items);setCursor(data.nextCursor);}
    }).catch(x=>{
      if(!controller.signal.aborted)setError(x instanceof DraftApiError&&x.status===401?'expired':'fail');
    }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>{controller.abort();more.current?.abort();};
  },[userId]);

  async function loadMore() {
    if (!cursor || more.current) return;
    const controller = new AbortController();
    more.current = controller;
    setLoading(true);setError(null);
    try {
      const data = await draftApi.list(userId,cursor,controller.signal);
      if (!controller.signal.aborted) {
        setItems(current=>[...new Map([...current,...data.items].map(item=>[item.id,item])).values()]);
        setCursor(data.nextCursor);
      }
    } catch(x) {if(!controller.signal.aborted)setError(x instanceof DraftApiError&&x.status===401?'expired':'fail');}
    finally {if(!controller.signal.aborted){more.current=null;setLoading(false);}}
  }

  return <section className="destination draft-screen">
    <div className="destination-heading">
      <h1>{c.drafts}</h1><p className="draft-private"><LockKeyhole size={17} aria-hidden/>{c.privateNote}</p>
      <Link className="ui-pill" to="/drafts/new" data-tone="violet"><Plus size={17} aria-hidden/>{c.newDraft}</Link>
    </div>
    {loading && <p role="status">{c.loading}</p>}
    {error && <p role="alert">{c[error]}</p>}
    {error==='expired' && <button type="button" className="ui-pill" onClick={()=>{void supabase?.auth.signOut({scope:'local'});}}>{c.signOut}</button>}
    {!loading && !error && items.length===0 && <p>{c.empty}</p>}
    {error!=='expired' && items.length>0 && <ul className="draft-items">{items.map(draft=>
      <li key={draft.id}><Link to={'/drafts/'+draft.id}><LockKeyhole size={16} aria-hidden/>
        <span dir="auto">{draft.title} <small>· {forge[draft.state]}</small></span>
        <time dateTime={draft.updatedAt}>{new Date(draft.updatedAt).toLocaleDateString(locale)}</time>
      </Link></li>,
    )}</ul>}
    {error!=='expired'&&<OriginInbox user={userId} locale={locale}/>}
    {cursor && error!=='expired' && <button type="button" className="ui-pill" disabled={loading} onClick={()=>{void loadMore();}}>{c.more}</button>}
  </section>;
}

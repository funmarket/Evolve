import {useEffect,useState} from 'react';
import {privateApi,PrivateApiError} from '../../auth/privateApi.ts';
import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {passportCopy,passportControls} from './copy.ts';
type Inquiry={id:string;note:string;at:string;sent:boolean};
export function FundingInbox({user,locale}:{user:string;locale:Locale}){
 const c=passportCopy(locale),controls=passportControls(locale),g=draftCopy(locale);
 const [items,setItems]=useState<Inquiry[]|null>(null),[error,setError]=useState(false);
 useEffect(()=>{
  const ctl=new AbortController();
  void privateApi<Inquiry[]>('/api/v1/funding-inquiries',user,{signal:ctl.signal})
   .then(x=>{if(!ctl.signal.aborted)setItems(x);})
   .catch(e=>{if(!ctl.signal.aborted&&!(e instanceof PrivateApiError&&e.status===503))setError(true);});
  return()=>ctl.abort();
 },[user]);
 if(!items&&!error)return null;
 return <section><h2>{c.funding}</h2>
  {error&&<p role="alert">{g.fail}</p>}
  {items?.length===0&&<p>{c.empty}</p>}
  {items&&<ul className="forge-versions">{items.map(x=><li key={x.id}>
   {x.sent?controls.sent:controls.received} · <time dateTime={x.at}>{new Date(x.at).toLocaleString(locale)}</time>
   <p dir="auto">{x.note}</p>
  </li>)}</ul>}
 </section>;
}

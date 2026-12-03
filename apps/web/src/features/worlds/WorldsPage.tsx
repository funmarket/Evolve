import {UsersRound} from 'lucide-react';
import {Link,useParams} from 'react-router-dom';
import type {Locale} from '../../localization/locales.ts';
import type {WebSession} from '../../auth/useWebSession.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {worldId,worldsEnabled} from './api.ts';
import {worldsCopy} from './copy.ts';
import {WorldsDirectory} from './WorldsDirectory.tsx';
import {WorldDetail} from './WorldDetail.tsx';
import './worlds.css';

export function WorldsPage({session,locale}:{session:WebSession;locale:Locale}){
 const {id}=useParams(),w=worldsCopy(locale),d=draftCopy(locale);
 if(!worldsEnabled||session.state==='off'||(id&&!worldId.test(id)))return <section className="empty-page"><h1>{w.title}</h1><p>{w.denied}</p></section>;
 if(session.state==='loading')return <p role="status">{d.loading}</p>;
 if(session.state!=='signedIn')return <section className="empty-page"><h1>{w.title}</h1><Link to="/signin" state={{next:id?'/worlds/'+id:'/worlds'}}>{d.signIn}</Link></section>;
 const user=session.session.user.id;
 return <section className="daily-page">
  <header className="daily-banner" data-tone="violet"><div className="daily-banner-lead"><span className="daily-glyph"><UsersRound size={24} aria-hidden/></span><div><h1>{w.title}</h1><p>{w.intro}</p></div></div></header>
  {id?<WorldDetail user={user} locale={locale} id={id} key={user+':'+id}/>:<WorldsDirectory user={user} locale={locale} key={user}/>}
 </section>;
}

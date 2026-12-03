import {useState} from 'react';
import {Building2,Compass,Fingerprint,Lightbulb,LockKeyhole,Rocket,UsersRound} from 'lucide-react';
import {Link} from 'react-router-dom';
import type {WebSession} from '../auth/useWebSession.ts';
import type {Label} from '../localization/messages.ts';
import type {Locale} from '../localization/locales.ts';
import {socialCopy} from '../localization/socialCopy.ts';
import {worldsEnabled} from '../features/worlds/api.ts';
import {Pulse} from '../features/pulse/Pulse.tsx';
import {homeJourneyCopy} from './homeJourneyCopy.ts';
import './daily.css';

type Props={t:(k:Label)=>string; locale:Locale; draftsAvailable:boolean; companiesAvailable:boolean; session:WebSession};
export function Home({t,locale,draftsAvailable,companiesAvailable,session}:Props) {
 const [view,setView]=useState<'forYou'|'following'|'communities'>('forYou');
 const journey=homeJourneyCopy[locale],c=socialCopy(locale);
 return <div className="daily-page">
  <header className="daily-banner" data-tone="mint">
   <div className="daily-banner-lead"><span className="daily-glyph"><Lightbulb size={23} aria-hidden/></span><div>
    <h1>{c.creation}</h1><p>{c.creationIntro}</p>
   </div></div>
   {draftsAvailable&&<div className="daily-actions">
    <Link className="ui-pill" data-tone="mint" to="/drafts/new" aria-label={journey.action}><LockKeyhole size={17} aria-hidden/>{t('create')}</Link>
    <Link className="ui-pill" data-tone="violet" to="/drafts" aria-describedby="private-creation-note"><Fingerprint size={18} aria-hidden/>ORIGIN</Link>
   </div>}
   <p id="private-creation-note" className="daily-note">{draftsAvailable?journey.privateNote:journey.unavailable}</p>
  </header>
  <div className="daily-shortcuts">
   {worldsEnabled?<Link to="/worlds" data-tone="violet"><UsersRound size={20} aria-hidden/><strong>{c.worlds}</strong></Link>:<div data-tone="violet"><UsersRound size={20} aria-hidden/><strong>{c.worlds}</strong><small>{c.notLive}</small></div>}
   {companiesAvailable?<Link data-tone="blue" to={session.state==='signedIn'?'/organizations':'/signin'} state={session.state==='signedIn'?undefined:{next:'/organizations'}}><Building2 size={20} aria-hidden/><strong>{c.companies}</strong></Link>
    :<div data-tone="blue"><Building2 size={20} aria-hidden/><strong>{c.companies}</strong><small>{c.notLive}</small></div>}
   <div data-tone="mint"><Rocket size={20} aria-hidden/><strong>{c.launches}</strong><small>{c.notLive}</small></div>
   <Link data-tone="amber" to="/explore"><Compass size={20} aria-hidden/><strong>{c.opportunities}</strong></Link>
  </div>
  <section className="daily-panel" aria-label={t('updates')}>
   <div className="daily-switch">
    {(['forYou','following','communities'] as const).map(key=><button key={key} type="button" aria-pressed={view===key} onClick={()=>setView(key)}>{c[key]}</button>)}
   </div>
   {view==='forYou'?<Pulse session={session} locale={locale}/>:<div className="daily-empty" role="status">
    <p>{view==='following'?c.followingOff:c.communitiesOff}</p>
   </div>}
  </section>
 </div>;
}

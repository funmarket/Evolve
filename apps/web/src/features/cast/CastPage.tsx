import type {WebSession} from '../../auth/useWebSession.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {castEnabled} from './api.ts';
import {CastPoolPanel} from './CastPoolPanel.tsx';
import {Link} from 'react-router-dom';
import {driftEnabled} from '../drift/api.ts';
import {driftCopy} from '../drift/copy.ts';
import {BottleWine,Clock3,Globe2,MessageCircle,ShieldCheck,Waves} from 'lucide-react';
import type {Locale} from '../../localization/locales.ts';
import {socialCopy} from '../../localization/socialCopy.ts';
import bottleArt from './assets/message-bottle.png';
import './cast.css';

export function CastPage({locale,webSession}:{locale:Locale;webSession:WebSession}) {
 const c=socialCopy(locale);
 return <section className="daily-page" aria-labelledby="cast-title">
  <header className="daily-banner cast-banner" data-tone="violet">
   <div className="cast-banner-copy"><div className="daily-banner-lead"><span className="daily-glyph"><BottleWine size={26} aria-hidden/></span><div>
    <h1 id="cast-title">{c.cast}</h1><p>{c.bottle}</p>
   </div></div>
   <p className="daily-prose">{c.castIntro}</p>
   <div className="daily-flag"><Globe2 size={16} aria-hidden/>{c.onePool}</div></div>
   <img className="cast-bottle-art" src={bottleArt} alt="" width={160} height={192}/>
  </header>
  {castEnabled&&webSession.state==='signedIn'?<CastPoolPanel key={webSession.session.user.id} user={webSession.session.user.id} locale={locale}/>:<div className="daily-panel cast-status">
   <span className="daily-glyph" data-tone="violet"><Waves size={21} aria-hidden/></span>
   <div>{castEnabled&&webSession.state==='guest'
    ?<Link className="primary" to="/signin" state={{next:'/cast'}}>{draftCopy(locale).signIn}</Link>
    :castEnabled&&webSession.state==='loading'?<p aria-busy="true">{c.cast}</p>:<><h2>{c.notLive}</h2><p>{c.castOff}</p></>}</div>
  </div>}
  {driftEnabled&&<Link className="primary" to="/drift"><Waves size={18} aria-hidden/>{driftCopy(locale).join}</Link>}
  <ul className="cast-rules">
   {([[Clock3,c.expires,'amber'],[MessageCircle,c.privateChat,'mint'],...(!castEnabled?[[ShieldCheck,c.mutualReveal,'violet'] as const]:[])] as const).map(([Icon,label,tone])=><li key={label} data-tone={tone}><Icon size={19} aria-hidden/>{label}</li>)}
  </ul>
 </section>;
}

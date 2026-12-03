import {BottleWine,Clock3,Globe2,MessageCircle,ShieldCheck,Waves} from 'lucide-react';
import type {Locale} from '../../localization/locales.ts';
import {socialCopy} from '../../localization/socialCopy.ts';

export function CastPage({locale}:{locale:Locale}) {
 const c=socialCopy(locale);
 return <section className="daily-page" aria-labelledby="cast-title">
  <header className="daily-banner cast-banner" data-tone="violet">
   <div className="daily-banner-lead"><span className="daily-glyph"><BottleWine size={26} aria-hidden/></span><div>
    <h1 id="cast-title">{c.cast}</h1><p>{c.bottle}</p>
   </div></div>
   <p className="daily-prose">{c.castIntro}</p>
   <div className="daily-flag"><Globe2 size={16} aria-hidden/>{c.onePool}</div>
  </header>
  <div className="daily-panel cast-status">
   <span className="daily-glyph" data-tone="violet"><Waves size={21} aria-hidden/></span>
   <div><h2>{c.notLive}</h2><p>{c.castOff}</p></div>
  </div>
  <ul className="cast-rules">
   {([[Clock3,c.expires,'amber'],[MessageCircle,c.privateChat,'mint'],[ShieldCheck,c.mutualReveal,'violet']] as const).map(([Icon,label,tone])=><li key={label} data-tone={tone}><Icon size={19} aria-hidden/>{label}</li>)}
  </ul>
 </section>;
}

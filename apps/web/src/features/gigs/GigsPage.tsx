import { BriefcaseBusiness, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Label } from '../../localization/messages.ts';
import { getGigsView, gigsHref } from './model.ts';

export function GigsPage({t}:{t:(key:Label)=>string}) {
 const [params]=useSearchParams();
 const view=getGigsView(params.get('view'));
 const talent=view==='talent';
 const Illustration=talent?UsersRound:BriefcaseBusiness;
 return <section className="destination">
  <div className="destination-heading">
   <p className="eyebrow">GIGSWAP</p>
   <h1>{t('gigs')}</h1><p>{t('gigsIntro')}</p>
  </div>
  <nav className="section-switch" aria-label={t('gigs')}>
   <Link className="ui-pill" data-tone="amber" to={gigsHref('work')} aria-current={!talent?'page':undefined}><BriefcaseBusiness size={17} aria-hidden/>{t('findWork')}</Link>
   <Link className="ui-pill" data-tone="teal" to={gigsHref('talent')} aria-current={talent?'page':undefined}><UsersRound size={17} aria-hidden/>{t('findTalent')}</Link>
  </nav>
  <div className="destination-empty" data-tone={talent?'teal':'amber'} aria-live="polite">
   <span className="tile-icon"><Illustration size={23} aria-hidden/></span>
   <h2>{t(talent?'talentEmptyTitle':'workEmptyTitle')}</h2>
   <p>{t(talent?'talentEmptyBody':'workEmptyBody')}</p>
  </div>
 </section>;
}

import { ArrowUpRight, BriefcaseBusiness, Layers3, Sparkles } from 'lucide-react';
import {Link} from 'react-router-dom';
import type {Label} from '../localization/messages.ts';
type Props={t:(k:Label)=>string};
export function Home({t}:Props) {
 return <>
  <section className="hero">
   <div className="hero-copy"><p className="eyebrow">{t('tag')}</p><h1>{t('title')}</h1>
   <p>{t('intro')}</p><Link className="ui-pill hero-action" data-tone="blue" to="/explore">{t('browse')}<ArrowUpRight size={17} aria-hidden/></Link></div>
   <div className="orbit" aria-hidden="true"><i/><i/><i/><i/><i/></div>
  </section>
  <section aria-label={t('updates')} className="discovery">
   {([[Layers3,'updates','blue'],[Sparkles,'talent','violet'],[BriefcaseBusiness,'opportunities','teal']] as const).map(([Icon,k,tone])=>
    <article className="section-card" data-tone={tone} key={k}><span className="tile-icon"><Icon size={20} aria-hidden/></span>
    <h2>{t(k)}</h2><p>{t('empty')}</p></article>)}
  </section>
  <section className="promise"><h2>{t('work')}</h2><p>{t('workSub')}</p></section>
 </>;
}

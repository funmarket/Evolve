import {Moon, Globe2} from 'lucide-react';
import {palettes,themeIds,type DarkTheme} from '../preferences/palettes.ts';
import type {Locale,Mode,Preferences} from '../preferences/model.ts';
import {locales} from '../localization/locales.ts';
import type {Label} from '../localization/messages.ts';
const themeNames:Record<DarkTheme,string>={green:'EVOLVE Green',black:'Black & White',gold:'Dark Gold',indigo:'Electric Indigo',ember:'Ember Slate',navy:'Navy Blue',harbor:'Harbor Blue',jade:'Jade Night',pillars:'Pillars Dark',carbon:'Carbon Dark'};
export function Settings({preferences:p,update,t}:{preferences:Preferences;update:(p:Preferences)=>void;t:(k:Label)=>string}) {
 return <div className="settings"><h1>{t('settings')}</h1>
 <section className="settings-card"><h2><Moon size={19} aria-hidden/>{t('appearance')}</h2>
 <fieldset><legend>{t('mode')}</legend><div className="options">
 {(['system','dark','light'] as Mode[]).map(mode=><label className="option" key={mode}><input type="radio" name="mode" checked={p.mode===mode} onChange={()=>update({...p,mode})}/><span>{t(mode)}</span></label>)}
 </div></fieldset>
 <fieldset><legend>{t('darkTheme')}</legend><div className="theme-list">
 {themeIds.filter((x):x is DarkTheme=>x!=='light').map(theme=><label key={theme} className="theme-row"><input type="radio" name="theme" checked={p.theme===theme} onChange={()=>update({...p,theme})}/><span style={{background:palettes[theme][6]}} className="swatch"/><span>{themeNames[theme]}</span></label>)}
 </div></fieldset></section>
 <section className="settings-card"><h2><Globe2 size={19} aria-hidden/>{t('language')}</h2>
 <label className="select-label">{t('language')}<select value={p.locale} onChange={e=>update({...p,locale:e.target.value as Locale})}>
 {Object.entries(locales).map(([code,name])=><option key={code} value={code} lang={code}>{name}</option>)}</select></label>
 <p className="help">{t('saved')}</p></section></div>;
}

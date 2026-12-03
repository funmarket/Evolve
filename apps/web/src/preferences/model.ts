import { themeIds, type DarkTheme } from './palettes.ts';
import {isLocale,type Locale} from '../localization/locales.ts';
export type {Locale} from '../localization/locales.ts';
export type Mode = 'system'|'dark'|'light';
export type Preferences = {mode:Mode; theme:DarkTheme; locale:Locale};
export const settingsKey='evolve.preferences.v1';
// Only accepted as old browser-storage values; these are not selectable names.
const legacyThemes:ReadonlyMap<string,DarkTheme>=new Map([
 ['discord','indigo'],['claude','ember'],['telegram','harbor'],['whatsapp','jade'],['workspace','carbon'],
]);

export function normalize(raw:unknown): Preferences {
 const p=(raw && typeof raw==='object'?raw:{}) as Partial<Preferences>;
 const themeId=typeof p.theme==='string'?legacyThemes.get(p.theme)??p.theme:undefined;
 const theme=themeIds.find(t=>t!=='light'&&t===themeId) as DarkTheme|undefined;
 return {mode:p.mode==='light'||p.mode==='dark'?p.mode:'system',theme:theme??'green',locale:isLocale(p.locale)?p.locale:'en'};
}
export function resolvePalette(p:Preferences, deviceDark:boolean) {
 return p.mode==='light'||(p.mode==='system'&&!deviceDark)?'light':p.theme;
}
export function direction(locale:Locale) { return {shell:'ltr',content:locale==='ar'||locale==='fa'?'rtl':'ltr'} as const; }
export function readPreferences():Preferences {
 try {return normalize(JSON.parse(localStorage.getItem(settingsKey)??'null'));}
 catch {return normalize(null);}
}

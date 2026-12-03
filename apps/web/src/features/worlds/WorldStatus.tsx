import type {Locale} from '../../localization/locales.ts';
import {draftCopy} from '../drafts/draftCopy.ts';
import {worldsCopy} from './copy.ts';

export function WorldStatus({error,locale}:{error:number|null;locale:Locale}){
 const w=worldsCopy(locale),d=draftCopy(locale);
 return error?<p role="alert">{error===404?w.denied:error===429?w.rate:d.fail}</p>:null;
}

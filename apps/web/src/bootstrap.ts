import { readPreferences, resolvePalette } from './preferences/model.ts';
import { applyPalette } from './preferences/palettes.ts';
const settings = readPreferences();
document.documentElement.lang=settings.locale;
document.documentElement.dir='ltr';
applyPalette(resolvePalette(settings,matchMedia('(prefers-color-scheme: dark)').matches));

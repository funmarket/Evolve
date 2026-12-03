export const locales={
 en:'English',fr:'Français',ar:'العربية',ja:'日本語',es:'Español',ru:'Русский',pt:'Português', 'zh-Hans':'简体中文',de:'Deutsch',fa:'فارسی',
} as const;
export type Locale=keyof typeof locales;
export function isLocale(value:unknown):value is Locale {
 return typeof value==='string'&&Object.hasOwn(locales,value);
}

export const iconTones={
 mint:{dark:'#6ce9ac',light:'#086647'},
 blue:{dark:'#81b8ff',light:'#2357a4'},
 violet:{dark:'#bda3ff',light:'#6335a6'},
 amber:{dark:'#f4c975',light:'#805300'},
 rose:{dark:'#f9a2c2',light:'#973451'},
 teal:{dark:'#6bdddf',light:'#12666b'},
 coral:{dark:'#ffada0',light:'#a43e31'},
} as const;
export type IconTone=keyof typeof iconTones;
export function getIconInk(tone:IconTone,scheme:'dark'|'light'){return iconTones[tone][scheme];}
export function applyIconTones(scheme:'dark'|'light',root:HTMLElement){
 for(const tone of Object.keys(iconTones) as IconTone[]) {
  root.style.setProperty('--icon-'+tone,getIconInk(tone,scheme));
 }
}

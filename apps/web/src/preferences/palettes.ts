import {applyIconTones} from '../design/iconTones.ts';
export const themeIds = ['green','black','gold','indigo','ember','navy','harbor','jade','pillars','carbon','light'] as const;
export type Theme = typeof themeIds[number];
export type DarkTheme = Exclude<Theme,'light'>;
const slots = ['bg','surface','raised','border','fg','muted','accent','on-accent'] as const;
export const palettes: Record<Theme, readonly string[]> = {
  green: ['#080f0b','#131d17','#1b2920','#44594b','#eff5f0','#a7b8ad','#75e4a1','#09150d'],
  black: ['#000000','#111111','#1d1d1d','#555555','#f5f5f5','#b4b4b4','#eeeeee','#121212'],
  gold: ['#0e0d0b','#191611','#231f19','#61513a','#f8efe1','#c3b59e','#e7c37b','#21170a'],
  indigo: ['#17191f','#22242d','#2a2e39','#53596e','#f2f3f8','#bbc0d2','#aaaaff','#15142e'],
  ember: ['#1b1a18','#24221f','#2d2925','#61574d','#f2ece4','#c4b9aa','#e3a486','#271812'],
  navy: ['#0b1220','#141f31','#1c2a40','#566a88','#f0f4ff','#b0bed5','#95b5fa','#101a2d'],
  harbor: ['#17212b','#242f3d','#2b3d50','#617488','#f4f8fc','#b9c8d7','#70bdf3','#10202c'],
  jade: ['#0b141a','#202c33','#293941','#61777f','#e9edef','#b1c0c5','#25d366','#092517'],
  pillars: ['#0b0f11','#151b1e','#1d2529','#46555c','#f0f3f4','#b4c0c5','#82b9f5','#0c1724'],
  carbon: ['#000000','#101010','#212121','#4b4b4b','#f5f5f5','#b6b6b6','#83b1ff','#0d1d35'],
  light: ['#f0f2f5','#ffffff','#e9eff7','#8190a4','#192330','#4f5d71','#0753bb','#ffffff'],
};
export function applyPalette(theme: Theme) {
 const root=document.documentElement;
 slots.forEach((slot,i)=>root.style.setProperty('--'+slot,palettes[theme][i]));
 const scheme=theme==='light'?'light':'dark';
 root.style.colorScheme=scheme;
 applyIconTones(scheme,root);
 root.dataset.theme=theme;
}

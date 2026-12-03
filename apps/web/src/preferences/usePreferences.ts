import { useState,useEffect } from 'react';
import { readPreferences, resolvePalette, settingsKey } from './model.ts';
import { applyPalette } from './palettes.ts';
export function usePreferences() {
 const [preferences,setPreferences]=useState(readPreferences);
 useEffect(()=>{
  const system=matchMedia('(prefers-color-scheme: dark)');
  function apply(){applyPalette(resolvePalette(preferences,system.matches));}
  apply();system.addEventListener('change',apply);
  document.documentElement.lang=preferences.locale;
  try {localStorage.setItem(settingsKey,JSON.stringify(preferences));} catch {/* Preferences still work for this session. */}
  return ()=>system.removeEventListener('change',apply);
 },[preferences]);
 return {preferences,setPreferences};
}

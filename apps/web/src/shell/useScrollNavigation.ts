import {useEffect,useState} from 'react';
import {nextNavVisibility} from './scrollVisibility.ts';

export function useScrollNavigation(route:string) {
 const [hidden,setHidden]=useState(false);
 useEffect(()=>{
  let previous={hidden:false,anchor:Math.max(0,window.scrollY)};
  setHidden(false);
  function onScroll(){
   const maximum=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
   const next=nextNavVisibility(previous,Math.min(window.scrollY,maximum));
   if(next.hidden!==previous.hidden)setHidden(next.hidden);
   previous=next;
  }
  window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>window.removeEventListener('scroll',onScroll);
 },[route]);
 return hidden;
}

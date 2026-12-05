import {useLayoutEffect,useRef} from 'react';

export function useDriftViewport(){
 const root=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const el=root.current, viewport=window.visualViewport;
  if(!el||!viewport)return;
  const update=()=>{
   if(viewport.scale===1){
    el.style.setProperty('--drift-height',viewport.height+'px');
    el.style.setProperty('--drift-top',viewport.offsetTop+'px');
   }else{
    el.style.removeProperty('--drift-height');
    el.style.removeProperty('--drift-top');
   }
  };
  update();
  viewport.addEventListener('resize',update);
  viewport.addEventListener('scroll',update);
  return ()=>{
   viewport.removeEventListener('resize',update);
   viewport.removeEventListener('scroll',update);
  };
 },[]);
 return root;
}

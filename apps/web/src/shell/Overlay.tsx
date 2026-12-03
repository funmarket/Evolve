import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';
export function Overlay({children,title,closeLabel,kind,onClose}:{
 children:ReactNode;title:string;closeLabel:string;kind:'drawer'|'sheet';onClose:()=>void;
}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const d=ref.current;
  const overflow=document.body.style.overflow;
  d?.showModal(); document.body.style.overflow='hidden';
  return ()=>{d?.close();document.body.style.overflow=overflow;};
 },[]);
 return <dialog ref={ref} aria-label={title} className={kind} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className="overlay-panel"><div className="overlay-header"><h2>{title}</h2><button type="button" className="icon-button" aria-label={closeLabel} onClick={onClose}><X size={20}/></button></div>{children}</div>
 </dialog>;
}

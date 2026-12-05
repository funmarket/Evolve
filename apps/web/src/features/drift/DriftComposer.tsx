import {useRef,useState,type FormEvent} from 'react';
import {Send,Smile} from 'lucide-react';
import type {DriftCopy} from './copy.ts';

const emoji=['😀','😂','🙂','😅','🤔','👋','🙌','🤝','💚','💯','🌊','🔥','✨','🎉','🚀','💡'];

export function DriftComposer({c,onSend}:{c:DriftCopy;onSend:(body:string,nonce:string)=>Promise<boolean>}){
 const [body,setBody]=useState(''),[picker,setPicker]=useState(false),[sending,setSending]=useState(false);
 const input=useRef<HTMLTextAreaElement>(null);
 const retry=useRef<{body:string;nonce:string}|null>(null);
 const submit=async(e:FormEvent)=>{
  e.preventDefault();
  const text=body.trim();
  if(sending||!text||[...text].length>2000)return;
  if(retry.current?.body!==text)retry.current={body:text,nonce:crypto.randomUUID()};
  setSending(true);
  try{
   if(await onSend(text,retry.current.nonce)){
    setBody('');retry.current=null;setPicker(false);
   }
  }finally{setSending(false);}
 };
 return <form className="drift-composer" onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape')setPicker(false);}}>
  <textarea ref={input} aria-label={c.message} placeholder={c.message} dir="auto" rows={1} value={body} maxLength={4000} readOnly={sending} onChange={e=>setBody(e.target.value)}/>
  <button className="drift-icon" type="button" aria-label={c.emoji} aria-expanded={picker} onClick={()=>setPicker(!picker)}><Smile size={21}/></button>
  <button className="drift-icon drift-send" type="submit" aria-label={c.send} disabled={sending||!body.trim()||[...body.trim()].length>2000}><Send size={20}/></button>
  {picker&&<div className="drift-emojis" aria-label={c.emoji}>{emoji.map(mark=><button type="button" key={mark} onClick={()=>{
   if(sending)return;
   const start=input.current?.selectionStart??body.length,end=input.current?.selectionEnd??start;
   setBody(body.slice(0,start)+mark+body.slice(end));setPicker(false);
   requestAnimationFrame(()=>{input.current?.focus();input.current?.setSelectionRange(start+mark.length,start+mark.length);});
  }}>{mark}</button>)}</div>}
 </form>;
}

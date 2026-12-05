import {useState,type FormEvent} from 'react';
import {Check,Dices,Shield} from 'lucide-react';
import type {DriftCopy} from './copy.ts';

const first=['Night','Quiet','Neon','Soft','Blue','Silver','Hidden','Lucky'];
const second=['Wave','Otter','Current','Orbit','Cove','Moon','Sparrow','Comet'];
function suggestion(){
 const [a,b,n]=crypto.getRandomValues(new Uint32Array(3));
 return first[a%first.length]+second[b%second.length]+(10+n%90);
}

export function DriftNickname({c,existing,onSave,busy}:{c:DriftCopy;existing?:string;onSave:(alias:string)=>void;busy:boolean}){
 const [alias,setAlias]=useState(existing??'');
 return <form className="drift-nickname" onSubmit={(e:FormEvent)=>{e.preventDefault();onSave(alias.trim());}}>
  <div className="drift-avatar-preview" aria-hidden>🌊</div>
  <label htmlFor="drift-nickname">{c.nickname}</label>
  <div className="drift-field">
   <input id="drift-nickname" dir="ltr" autoComplete="off" spellCheck={false} value={alias} required minLength={2} maxLength={32} pattern="[A-Za-z0-9_]{2,32}" onChange={e=>setAlias(e.target.value)} />
   <button className="drift-icon" type="button" aria-label={c.nickname+' 🎲'} onClick={()=>setAlias(suggestion())}><Dices size={19}/></button>
  </div>
  <div className="drift-privacy"><Shield size={18} aria-hidden/><p>{c.privacy}</p></div>
  <button className="primary" type="submit" disabled={busy}><Check size={18} aria-hidden/>{existing?c.change:c.join}</button>
 </form>;
}

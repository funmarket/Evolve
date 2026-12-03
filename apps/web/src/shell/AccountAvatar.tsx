import {UserRound} from 'lucide-react';
import {useState} from 'react';
import './accountAvatar.css';

export function AccountAvatar({src}:{src:string|null}){
 const [failed,setFailed]=useState<string|null>(null);
 return src&&failed!==src
  ?<img className="account-avatar-image" src={src} alt="" width={40} height={40} onError={()=>setFailed(src)}/>
  :<UserRound size={19} aria-hidden/>;
}

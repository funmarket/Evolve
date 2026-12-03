import {useEffect,useRef,useState} from 'react';
import {privateApi,privateResponse,PrivateApiError} from '../../auth/privateApi.ts';
import './imagePreview.css';

type Labels={label:string;hint:string;upload:string;remove:string;loading:string;error:string;saved:string;invalid:string};
type Props={path:string;user:string;labels:Labels;kind?:'avatar'|'cover'};
const TYPES=['image/jpeg','image/png','image/webp'];
export function RestrictedImageUpload({path,user,labels:c,kind='avatar'}:Props){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
 const [file,setFile]=useState<File|null>(null);
 const [status,setStatus]=useState(''),[src,setSrc]=useState<string|null>(null);
 const [version,setVersion]=useState(0);
 const objectUrl=useRef<string|null>(null),call=useRef<AbortController|null>(null);

 useEffect(()=>{
  const ctl=new AbortController();
  async function load(){
   try{
    const snapshot=await privateApi<{enabled:boolean;hasAvatar:boolean}>(path+'/status',user,{signal:ctl.signal});
    if(ctl.signal.aborted)return;
    setEnabled(snapshot.enabled);
    if(!snapshot.enabled||!snapshot.hasAvatar){setSrc(null);return;}
    const result=await privateResponse(path+'?variant=card',user,{signal:ctl.signal});
    const blob=await result.blob();
    if(ctl.signal.aborted)return;
    if(result.headers.get('content-type')!=='image/webp'||blob.size>512*1024){setError(c.error);return;}
    const next=URL.createObjectURL(blob);
    setSrc(next);objectUrl.current=next;
   }catch(e){
    if(!ctl.signal.aborted&&!(e instanceof PrivateApiError&&[404,503].includes(e.status)))setError(c.error);
   }
  }
  void load();
  return ()=>{ctl.abort();if(objectUrl.current){URL.revokeObjectURL(objectUrl.current);objectUrl.current=null;}};
 },[path,user,version,c.error]);
 useEffect(()=>()=>call.current?.abort(),[]);

 async function submit(remove:boolean){
  if(call.current||(!remove&&!file))return;
  const ctl=new AbortController();call.current=ctl;setBusy(true);setError(null);setStatus('');
  try{
   await privateApi(path,user,remove?{method:'DELETE',signal:ctl.signal}
    :{method:'POST',body:file,headers:{'Content-Type':file!.type},signal:ctl.signal});
   if(!ctl.signal.aborted){setFile(null);setSrc(null);setStatus(c.saved);setVersion(v=>v+1);}
  }catch(e){
   if(!ctl.signal.aborted)setError(e instanceof PrivateApiError&&[413,415,422].includes(e.status)?c.invalid:c.error);
  }finally{if(!ctl.signal.aborted){call.current=null;setBusy(false);}}
 }
 if(!enabled)return null;
 return <section className="forge-panel" aria-label={c.label}>
  <h2>{c.label}</h2><p>{c.hint}</p>
  {src&&<img className={kind==='cover'?'profile-media-cover':'passport-avatar'} src={src} alt={c.label} width={kind==='cover'?1200:100} height={kind==='cover'?400:100}/>}
  <label>{c.label}<input key={version} type="file" accept={TYPES.join(',')} disabled={busy} onChange={event=>{
   const picked=event.target.files?.[0]??null;setError(null);setStatus('');
   if(picked&&(!TYPES.includes(picked.type)||picked.size>3*1024*1024)){setFile(null);setError(c.invalid);}
   else setFile(picked);
  }}/></label>
  <div className="forge-actions">
   <button className="ui-pill" type="button" disabled={busy||!file} onClick={()=>void submit(false)}>{busy?c.loading:c.upload}</button>
   {src&&<button className="ui-pill" type="button" disabled={busy} onClick={()=>void submit(true)}>{c.remove}</button>}
  </div>
  {error&&<p role="alert">{error}</p>}
  {status&&<p role="status">{status}</p>}
 </section>;
}

import {useCallback,useEffect,useState} from 'react';
import {readRestrictedImage} from '../media/restrictedImage.ts';

const avatarPath='/api/v1/passport/avatar';
type Thumbnail={user:string;revision:number;url:string};

export function useAccountAvatar(user:string|null){
 const [revision,setRevision]=useState(0);
 const [thumbnail,setThumbnail]=useState<Thumbnail|null>(null);
 const refresh=useCallback(()=>setRevision(value=>value+1),[]);
 useEffect(()=>{
  if(!user)return;
  const controller=new AbortController();
  let url:string|undefined;
  void readRestrictedImage(avatarPath,user,'thumb',controller.signal).then(blob=>{
   if(controller.signal.aborted)return;
   url=URL.createObjectURL(blob);
   setThumbnail({user,revision,url});
  }).catch(()=>{
   if(!controller.signal.aborted)setThumbnail(null);
  });
  return ()=>{
   controller.abort();
   if(url)URL.revokeObjectURL(url);
  };
 },[user,revision]);
 return {src:thumbnail?.user===user&&thumbnail.revision===revision?thumbnail.url:null,refresh};
}

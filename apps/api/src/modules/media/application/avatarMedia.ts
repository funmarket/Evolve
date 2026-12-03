import {AVATAR_VARIANTS,avatarKey,mayReadAsset,type AvatarVariant,type ImageNamespace} from '../domain/policy.ts';
import type {AvatarRepository} from './repository.ts';
import type {MediaStorage} from './storage.ts';

type Processor=(bytes:Uint8Array,type:string)=>Promise<Record<AvatarVariant,Uint8Array>>;
export function makeAvatarMedia(repo:AvatarRepository,storage:MediaStorage,process:Processor,namespace:ImageNamespace='passport-avatar'){
 return {
  async replace(account:string,source:Uint8Array,type:string){
   // Check the domain's reference before decoding or talking to the provider.
   const reserved=await repo.reserve(account);
   if(!reserved)return {kind:'missing'} as const;
   let variants;
   try{variants=await process(source,type);}
   catch{await repo.retireReservation(account,reserved.id);return {kind:'invalid'} as const;}
   try{
    for(const variant of AVATAR_VARIANTS)await storage.put(avatarKey(account,reserved.id,variant,namespace),variants[variant],'image/webp');
    if(await repo.activate(account,reserved.id))return {kind:'saved'} as const;
   }catch{/* The current domain reference stays intact. */}
   await repo.retireReservation(account,reserved.id);
   return {kind:'unavailable'} as const;
  },
  async read(account:string|null,variant:AvatarVariant){
   if(!account)return null;
   const asset=await repo.current(account);
   if(!asset||!mayReadAsset(asset,account,true))return null;
   const bytes=await storage.get(avatarKey(asset.owner,asset.id,variant,namespace),512*1024);
   if(!bytes)return null;
   // Re-check after byte fetch: do not deliver a concurrently replaced or removed attachment.
   return (await repo.current(account))?.id===asset.id?bytes:null;
  },
  exists:async(account:string)=>Boolean(await repo.current(account)),
  remove:(account:string)=>repo.detach(account),
  async reconcile(){
   let purged=0,failed=0;
   for(const claim of await repo.claimCleanup()){
    try{
     for(const v of AVATAR_VARIANTS)await storage.remove(avatarKey(claim.owner,claim.id,v,namespace));
     if(await repo.finishCleanup(claim))purged++;
    }catch{failed++;}
   }
   return {purged,failed};
  },
 };
}
export type AvatarMedia=ReturnType<typeof makeAvatarMedia>;

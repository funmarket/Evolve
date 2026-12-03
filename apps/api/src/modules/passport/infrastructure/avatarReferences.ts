import type {AvatarReferences} from '../../media/application/repository.ts';

export function makePassportAvatarReferences():AvatarReferences{
 return {
  lockOwner:async(tx,owner)=>{
   const {rows}=await tx.query<{avatar_asset_id:string|null}>('SELECT avatar_asset_id FROM passport.profiles WHERE account_id=$1 FOR UPDATE',[owner]);
   return rows[0]?{current:rows[0].avatar_asset_id}:null;
  },
  current:async(tx,owner)=>{
   const {rows}=await tx.query<{avatar_asset_id:string|null}>('SELECT avatar_asset_id FROM passport.profiles WHERE account_id=$1',[owner]);
   return rows[0]?.avatar_asset_id??null;
  },
  set:async(tx,owner,asset)=>{
   const {rows}=await tx.query('UPDATE passport.profiles SET avatar_asset_id=$2 WHERE account_id=$1 RETURNING account_id',[owner,asset]);
   if(!rows.length)throw new Error('Passport avatar reference unavailable');
  },
 };
}

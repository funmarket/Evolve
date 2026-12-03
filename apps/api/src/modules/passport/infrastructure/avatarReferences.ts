import type {AvatarReferences} from '../../media/application/repository.ts';

export function makePassportAvatarReferences(slot:'avatar'|'cover'='avatar'):AvatarReferences{
 const column=slot==='cover'?'cover_asset_id':'avatar_asset_id';
 return {
  lockOwner:async(tx,owner)=>{
   const {rows}=await tx.query<{asset_id:string|null}>(`SELECT ${column} AS asset_id FROM passport.profiles WHERE account_id=$1 FOR UPDATE`,[owner]);
   return rows[0]?{current:rows[0].asset_id}:null;
  },
  current:async(tx,owner)=>{
   const {rows}=await tx.query<{asset_id:string|null}>(`SELECT ${column} AS asset_id FROM passport.profiles WHERE account_id=$1`,[owner]);
   return rows[0]?.asset_id??null;
  },
  set:async(tx,owner,asset)=>{
   const {rows}=await tx.query(`UPDATE passport.profiles SET ${column}=$2 WHERE account_id=$1 RETURNING account_id`,[owner,asset]);
   if(!rows.length)throw new Error('Passport avatar reference unavailable');
  },
 };
}

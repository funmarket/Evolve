import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {AvatarReferences,AvatarRepository} from '../application/repository.ts';
import type {ImageNamespace,MediaAsset} from '../domain/policy.ts';

const view='id,owner_account_id AS owner,visibility,status';
export function makePgMediaRepository(db:TransactionalDatabase,domain:AvatarReferences,namespace:ImageNamespace='passport-avatar'):AvatarRepository{
 function owner<T>(account:string,fn:(tx:DatabaseTransaction)=>Promise<T>){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[account]);
   return fn(tx);
  });
 }
 async function retire(tx:DatabaseTransaction,account:string,id:string,from:'staging'|'ready'){
  await tx.query(`UPDATE media.assets SET status='retired',cleanup_at=statement_timestamp()
   WHERE id=$1 AND owner_account_id=$2 AND status=$3 AND namespace=$4`,[id,account,from,namespace]);
 }
 return {
  reserve:account=>owner(account,async tx=>{
   // Passport owns the attachment slot. This row lock also bounds pending uploads.
   if(!await domain.lockOwner(tx,account))return null;
   const {rows}=await tx.query<MediaAsset>(`INSERT INTO media.assets(id,owner_account_id,namespace)
    SELECT $1,$2,$3 WHERE (SELECT count(*) FROM media.assets
    WHERE owner_account_id=$2 AND status='staging')<8 RETURNING ${view}`,[randomUUID(),account,namespace]);
   return rows[0]??null;
  }),
  activate:(account,id)=>owner(account,async tx=>{
   const ref=await domain.lockOwner(tx,account);
   if(!ref)return false;
   const {rows}=await tx.query(`UPDATE media.assets SET status='ready'
    WHERE id=$1 AND owner_account_id=$2 AND status='staging' AND namespace=$3
    AND created_at>=statement_timestamp()-interval '25 minutes' RETURNING id`,[id,account,namespace]);
   if(!rows.length)return false;
   await domain.set(tx,account,id);
   if(ref.current)await retire(tx,account,ref.current,'ready');
   return true;
  }),
  current:account=>owner(account,async tx=>{
   const id=await domain.current(tx,account);
   if(!id)return null;
   const {rows}=await tx.query<MediaAsset>(`SELECT ${view} FROM media.assets
    WHERE id=$1 AND owner_account_id=$2 AND status='ready' AND namespace=$3`,[id,account,namespace]);
   return rows[0]??null;
  }),
  retireReservation:(account,id)=>owner(account,tx=>retire(tx,account,id,'staging')),
  detach:account=>owner(account,async tx=>{
   const ref=await domain.lockOwner(tx,account);
   if(!ref?.current)return false;
   await domain.set(tx,account,null);await retire(tx,account,ref.current,'ready');return true;
  }),
  claimCleanup:()=>db.transaction(async tx=>(await tx.query<{id:string;owner:string;lease:string}>(
    namespace==='passport-avatar'?'SELECT asset_id AS id,owner_id AS owner,lease FROM media.claim_cleanup()':
     'SELECT asset_id AS id,owner_id AS owner,lease FROM media.claim_image_cleanup($1)',namespace==='passport-avatar'?[]:[namespace])).rows),
  finishCleanup:claim=>db.transaction(async tx=>(await tx.query<{removed:boolean}>(
   'SELECT media.finish_cleanup($1,$2) AS removed',[claim.id,claim.lease])).rows[0]?.removed===true),
 };
}

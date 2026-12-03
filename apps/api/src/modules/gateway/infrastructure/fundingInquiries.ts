import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';

export function makeFundingInquiries(db:TransactionalDatabase,lockShareTransition:(tx:DatabaseTransaction,shareId:string)=>Promise<void>){
 function actor<T>(who:VerifiedActor,fn:(tx:DatabaseTransaction)=>Promise<T>){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[who.accountId]);
   return fn(tx);
  });
 }
 return {
  list:(who:VerifiedActor)=>actor(who,async tx=>{
   const {rows}=await tx.query<{id:string;note:string;sent:boolean;submitted_at:string|Date}>(`
    SELECT id,note,(sender_account_id=$1) AS sent,submitted_at FROM gateway.funding_inquiries
     WHERE owner_account_id=$1 OR sender_account_id=$1
     ORDER BY submitted_at DESC,id DESC LIMIT 50`,[who.accountId]);
   return rows.map(row=>({id:row.id,note:row.note,sent:row.sent,at:new Date(row.submitted_at).toISOString()}));
  }),
  submit:(who:VerifiedActor,share:string,note:string)=>actor(who,async tx=>{
   await lockShareTransition(tx,share);
   const {rows}=await tx.query<{id:string}>(`
    INSERT INTO gateway.funding_inquiries(id,share_id,owner_account_id,sender_account_id,note)
     SELECT $1,$2,t.owner,$3,$4 FROM (SELECT origin_lock.funding_target($2) AS owner) t
     WHERE t.owner IS NOT NULL ON CONFLICT(share_id) DO NOTHING RETURNING id`,[randomUUID(),share,who.accountId,note]);
   return rows[0]??null;
  }),
 };
}
export type FundingInquiries=ReturnType<typeof makeFundingInquiries>;

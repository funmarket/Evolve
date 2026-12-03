import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import type {PassportRepository,Profile,CreditProjection} from '../application/credit.ts';

const projection='id, display_name AS "displayName", role, statement, allow_hiring AS "allowHiring"';
export function makePgPassportRepository(db:TransactionalDatabase):PassportRepository{
 function asActor<T>(actor:VerifiedActor,query:(tx:DatabaseTransaction)=>Promise<T>){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor.accountId]);
   return query(tx);
  });
 }
 async function lockCredit(tx:DatabaseTransaction,id:string){
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 673103))',[id]);
 }
 return {
  profile:actor=>asActor(actor,async tx=>{
   const {rows}=await tx.query<Profile>('SELECT display_name AS "displayName",headline FROM passport.profiles WHERE account_id=$1',[actor.accountId]);
   return rows[0]??null;
  }),
  saveProfile:(actor,input)=>asActor(actor,async tx=>{
   const {rows}=await tx.query<Profile>(`
    INSERT INTO passport.profiles(account_id,display_name,headline) VALUES($1,$2,$3)
    ON CONFLICT(account_id) DO UPDATE SET display_name=EXCLUDED.display_name, headline=EXCLUDED.headline
    RETURNING display_name AS "displayName",headline`,[actor.accountId,input.displayName,input.headline]);
   return rows[0]??null;
  }),
  issue:(actor,source,input)=>asActor(actor,async tx=>{
   await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 673104))',[actor.accountId]);
   const {rows}=await tx.query<{id:string}>(`
    INSERT INTO passport.credits(id,owner_account_id,recipient_account_id,project_id,forge_revision,display_name,role,statement,allow_hiring)
    SELECT $1,$2,a.id,$4,$5,(SELECT display_name FROM passport.profiles WHERE account_id=$2),$6,$7,$8 FROM identity.accounts a WHERE a.id=$3 AND a.state='active' AND a.id<>$2
      AND (SELECT count(*) FROM passport.credits WHERE owner_account_id=$2 AND withdrawn_at IS NULL)<50
    ON CONFLICT(project_id,recipient_account_id) WHERE withdrawn_at IS NULL DO NOTHING RETURNING id`,
    [randomUUID(),actor.accountId,input.recipient,source.id,source.revision,input.role,input.statement,input.allowHiring]);
   return rows[0]??null;
  }),
  own:actor=>asActor(actor,async tx=>(await tx.query<CreditProjection&{withdrawn:boolean;recipient:string;project:string}>(`
    SELECT ${projection},(withdrawn_at IS NOT NULL) AS withdrawn, recipient_account_id AS recipient,project_id AS project
    FROM passport.credits WHERE owner_account_id=$1
    ORDER BY (withdrawn_at IS NULL) DESC,consent_at DESC,id DESC LIMIT 100`,[actor.accountId])).rows),
  inbox:actor=>asActor(actor,async tx=>(await tx.query<CreditProjection>(`
    SELECT ${projection} FROM passport.credits WHERE recipient_account_id=$1 AND withdrawn_at IS NULL
    ORDER BY consent_at DESC,id DESC LIMIT 50`,[actor.accountId])).rows),
  withdraw:(actor,id)=>asActor(actor,async tx=>{
   await lockCredit(tx,id);
   const {rows}=await tx.query('UPDATE passport.credits SET withdrawn_at=statement_timestamp() WHERE id=$1 AND owner_account_id=$2 AND withdrawn_at IS NULL RETURNING id',[id,actor.accountId]);
   return rows.length>0;
  }),
  contact:(actor,id,note)=>asActor(actor,async tx=>{
   await lockCredit(tx,id);
   const {rows}=await tx.query<{id:string}>(`
    INSERT INTO passport.hiring_inquiries(id,credit_id,owner_account_id,sender_account_id,note)
    SELECT $1,c.id,c.owner_account_id,c.recipient_account_id,$4 FROM passport.credits c
    WHERE c.id=$2 AND c.recipient_account_id=$3 AND c.withdrawn_at IS NULL AND c.allow_hiring
    ON CONFLICT(credit_id) DO NOTHING RETURNING id`,[randomUUID(),id,actor.accountId,note]);
   return rows[0]??null;
  }),
  inquiries:actor=>asActor(actor,async tx=>{
   const {rows}=await tx.query<{id:string;note:string;received_at:Date|string;sent:boolean}>(`
    SELECT id,note,received_at,(sender_account_id=$1) AS sent FROM passport.hiring_inquiries
    WHERE owner_account_id=$1 OR sender_account_id=$1 ORDER BY received_at DESC,id DESC LIMIT 50`,[actor.accountId]);
   return rows.map(row=>({id:row.id,note:row.note,at:new Date(row.received_at).toISOString(),sent:row.sent}));
  }),
 };
}

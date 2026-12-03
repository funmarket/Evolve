import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerificationCase,VerificationRepository} from '../application/verification.ts';
const projection='x.id,x.company_id AS "companyId",x.legal_name AS "legalName",x.jurisdiction,x.registry_reference AS "registryReference",x.registry_url AS "registryUrl",x.state';
export function makePgVerification(database:TransactionalDatabase):VerificationRepository{
 const run=<R>(actor:string,fn:(q:DatabaseTransaction)=>Promise<R>)=>database.transaction(async q=>{
  await q.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
  return fn(q);
 });
 const reviewer=async(q:DatabaseTransaction)=>(await q.query<{ok:boolean}>(
  'SELECT organizations.is_verification_reviewer() AS ok')).rows[0]?.ok===true;
 return {
  overview:actor=>run(actor,async q=>({canReview:await reviewer(q),cases:(await q.query<VerificationCase>(
   `SELECT ${projection} FROM organizations.verification_cases x WHERE owner_account_id=$1 ORDER BY opened_at DESC,id LIMIT 60`,[actor])).rows})),
  reviewQueue:actor=>run(actor,async q=>{
   if(!await reviewer(q))return null;
   return (await q.query<VerificationCase>(`SELECT ${projection} FROM organizations.verification_cases x
    WHERE x.owner_account_id<>$1 AND x.state IN ('pending','approved')
    AND NOT EXISTS(SELECT 1 FROM organizations.representatives r WHERE r.company_id=x.company_id AND r.recipient_account_id=$1)
    ORDER BY (x.state<>'pending'),x.opened_at,x.id LIMIT 60`,[actor])).rows;
  }),
  submit:(actor,evidence)=>run(actor,async q=>(await q.query<{id:string}>(
   `INSERT INTO organizations.verification_cases(id,company_id,owner_account_id,jurisdiction,registry_reference,registry_url)
    SELECT $1,c.id,$2,$4,$5,$6 FROM organizations.companies c
    WHERE c.id=$3 AND c.owner_account_id=$2 AND c.verification='unverified'
    ON CONFLICT DO NOTHING RETURNING id`,
   [randomUUID(),actor,evidence.companyId,evidence.jurisdiction,evidence.registryReference,evidence.registryUrl])).rows[0]??null),
  decide:(actor,id,action,reason,authority)=>run(actor,async q=>(await q.query<{ok:boolean}>(
   'SELECT organizations.decide_verification($1,$2,$3,$4,$5) AS ok',[id,action,reason,authority?.method??null,authority?.reference??null])).rows[0]?.ok===true),
 };
}

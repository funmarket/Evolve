import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {CompanyInvitation,Organizations,PrivateCompany} from '../application/companies.ts';
import {decideRepresentativeTransition,type RepresentativeInvitation} from '../domain/organizationPolicy.ts';

const companyProjection="id,name,summary,visibility,verification,CASE WHEN owner_account_id=$1 THEN 'owner' ELSE 'representative' END AS role";
const invitationProjection="id,company_id AS \"companyId\",company_name AS \"companyName\",recipient_account_id AS recipient,state,CASE WHEN owner_account_id=$1 THEN 'sent' ELSE 'received' END AS direction";
export function makePgOrganizations(database:TransactionalDatabase):Organizations{
 const run=<R>(actor:string,fn:(q:DatabaseTransaction)=>Promise<R>)=>database.transaction(async q=>{
  await q.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
  return fn(q);
 });
 return {
  list:actor=>run(actor,async q=>{
   const companies=(await q.query<PrivateCompany>(`SELECT ${companyProjection} FROM organizations.companies ORDER BY created_at DESC,id LIMIT 100`,[actor])).rows;
   const invitations=(await q.query<CompanyInvitation>(`SELECT ${invitationProjection} FROM organizations.representatives ORDER BY changed_at DESC,id LIMIT 100`,[actor])).rows;
   return {companies,invitations};
  }),
  get:(actor,id)=>run(actor,async q=>(await q.query<PrivateCompany>(
   `SELECT ${companyProjection} FROM organizations.companies WHERE id=$2`,[actor,id])).rows[0]??null),
  create:(actor,input)=>run(actor,async q=>{
   const r=await q.query<PrivateCompany>(`INSERT INTO organizations.companies(id,owner_account_id,name,summary)
     VALUES($2,$1,$3,$4) RETURNING ${companyProjection}`,[actor,randomUUID(),input.name,input.summary]);
   return r.rows[0]!;
  }),
  update:(actor,id,input)=>run(actor,async q=>(await q.query<PrivateCompany>(
   `UPDATE organizations.companies SET name=$3,summary=$4 WHERE id=$2 AND owner_account_id=$1 RETURNING ${companyProjection}`,
   [actor,id,input.name,input.summary])).rows[0]??null),
  invite:(actor,id,recipient)=>run(actor,async q=>{
   if(actor===recipient)return null;
   return (await q.query<CompanyInvitation>(
    `INSERT INTO organizations.representatives(id,company_id,owner_account_id,recipient_account_id)
     SELECT $2,c.id,$1,$4 FROM organizations.companies c
     WHERE c.id=$3 AND c.owner_account_id=$1
      AND EXISTS(SELECT 1 FROM identity.accounts p WHERE p.id=$4 AND p.state='active')
     ON CONFLICT DO NOTHING RETURNING ${invitationProjection}`,[actor,randomUUID(),id,recipient])).rows[0]??null;
  }),
  transition:(actor,id,action)=>run(actor,async q=>{
   const r=await q.query<RepresentativeInvitation>(
    'SELECT owner_account_id AS owner,recipient_account_id AS recipient,state FROM organizations.representatives WHERE id=$1 FOR UPDATE',[id]);
   const current=r.rows[0];if(!current)return null;
   const next=decideRepresentativeTransition(current,actor,action);if(!next)return null;
   return (await q.query<CompanyInvitation>(
    `UPDATE organizations.representatives SET state=$3 WHERE id=$2 RETURNING ${invitationProjection}`,
    [actor,id,next])).rows[0]??null;
  }),
 };
}

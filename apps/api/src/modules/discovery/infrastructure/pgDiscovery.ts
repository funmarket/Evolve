import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {OwnTeaser,PermissionedDiscovery} from '../application/discovery.ts';
import {projectTeaser,type ReviewerTeaser} from '../domain/teasers.ts';

const own='id,title,summary,category,stage,project_id AS "projectId",organization_id AS "organizationId",withdrawn_at IS NOT NULL AS withdrawn';
export function makePgDiscovery(database:TransactionalDatabase):PermissionedDiscovery{
 const run=<R>(actor:string,fn:(q:DatabaseTransaction)=>Promise<R>)=>database.transaction(async q=>{
  await q.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
  return fn(q);
 });
 return {
  own:actor=>run(actor,async q=>(await q.query<OwnTeaser>(
   `SELECT ${own} FROM discovery.teasers WHERE creator_account_id=$1 ORDER BY consented_at DESC,id LIMIT 100`,[actor])).rows),
  review:(actor,org,category)=>run(actor,async q=>(await q.query<ReviewerTeaser>(
   'SELECT id,title,summary,category,stage FROM discovery.review_teasers($1,$2)',[org,category])).rows.map(projectTeaser)),
  async consent(actor,project,org,value){
   try{return await run(actor,async q=>{
    const {rows}=await q.query<OwnTeaser>(`INSERT INTO discovery.teasers(id,project_id,creator_account_id,organization_id,title,summary,category,stage)
     SELECT $1,p.id,$3,$4,$5,$6,$7,$8 FROM forge.projects p
      WHERE p.id=$2 AND p.owner_account_id=$3 AND p.state='draft'
      ON CONFLICT DO NOTHING RETURNING ${own}`,[randomUUID(),project,actor,org,value.title,value.summary,value.category,value.stage]);
    return rows[0]??null;
   });}catch(error){
    if(typeof error==='object'&&error!==null&&'code' in error&&error.code==='23503')return null;
    throw error;
   }
  },
  withdraw:(actor,id)=>run(actor,async q=>(await q.query(
   'UPDATE discovery.teasers SET withdrawn_at=statement_timestamp() WHERE id=$1 AND creator_account_id=$2 AND withdrawn_at IS NULL RETURNING id',[id,actor])).rows.length===1),
 };
}

import type {TransactionalDatabase} from '../../../database/transaction.ts';
import type {WorldsService} from '../application/worlds.ts';
export function makePgWorlds(db:TransactionalDatabase):WorldsService {
 const run=(actor:string,sql:string,values:unknown[])=>db.transaction(async tx=>{
  await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
  return (await tx.query<{result:unknown}>(sql,values)).rows[0]?.result??null;
 });
 return {
  read:(a,view,w,c)=>run(a,'SELECT worlds.read($1,$2,$3,$4) AS result',[view,w??null,c?.time??null,c?.id??null]),
  create:(a,n,s,v)=>run(a,'SELECT worlds.create_community($1,$2,$3) AS result',[n,s,v]),
  manageInvite:(a,w,i)=>run(a,'SELECT worlds.manage_invite($1,$2) AS result',[w,i]),
  request:(a,w,c,n)=>run(a,'SELECT worlds.request_membership($1,$2,$3) AS result',[w,c,n]),
  decide:(a,w,m,d)=>run(a,'SELECT worlds.decide_membership($1,$2,$3) AS result',[w,m,d]),
 };
}

import type {TransactionalDatabase} from '../../../database/transaction.ts';
import type {CastPool} from '../application/pool.ts';

export function makePgCastPool(db:TransactionalDatabase):CastPool {
 function run<T>(actor:string,sql:string,parameters:unknown[]):Promise<T|null>{
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
   return (await tx.query<{result:T|null}>(sql,parameters)).rows[0]?.result??null;
  });
 }
 return {
  floating:actor=>run(actor,'SELECT cast_pool.floating() AS result',[]),
  availability:actor=>run(actor,'SELECT cast_pool.availability() AS result',[]),
  pickUp:(actor,bottleId)=>run(actor,'SELECT cast_pool.pick_up($1) AS result',[bottleId]),
  launch:(actor,body,nonce)=>run(actor,'SELECT cast_pool.launch($1,$2) AS result',[body,nonce]),
 };
}

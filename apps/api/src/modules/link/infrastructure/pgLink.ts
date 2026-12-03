import type {TransactionalDatabase} from '../../../database/transaction.ts';
import type {LinkService} from '../application/link.ts';
export function makePgLink(db:TransactionalDatabase):LinkService {
 function run(actor:string,sql:string,params:unknown[]){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
   return (await tx.query<{result:unknown}>(sql,params)).rows[0]?.result??null;
  });
 }
 return {
  read:(actor,op,id,cursor)=>run(actor,'SELECT link.read($1,$2,$3,$4) AS result',[op,id??null,cursor?.time??null,cursor?.id??null]),
  write:(actor,op,id,input)=>run(actor,'SELECT link.write($1,$2,$3,$4,$5) AS result',[op,id??null,input?.accept??null,input?.body??null,input?.nonce??null]),
 };
}

import type {TransactionalDatabase} from '../../../database/transaction.ts';
import type {NotificationsService} from '../application/notifications.ts';
export function makePgNotifications(db:TransactionalDatabase):NotificationsService {
 function run(actor:string,sql:string,params:unknown[]){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
   return (await tx.query<{result:unknown}>(sql,params)).rows[0]?.result??null;
  });
 }
 return {
  read:(actor,op,cursor)=>run(actor,'SELECT notifications.read($1,$2,$3) AS result',[op,cursor?.time??null,cursor?.id??null]),
  markRead:(actor,id)=>run(actor,'SELECT notifications.mark_read($1) AS result',[id]),
 };
}

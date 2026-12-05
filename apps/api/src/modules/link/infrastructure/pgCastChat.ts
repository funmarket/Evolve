import type {TransactionalDatabase} from '../../../database/transaction.ts';
import type {LinkCastChat,LinkCastChatReader} from '../application/castChat.ts';

export function makePgCastChat(db:TransactionalDatabase):LinkCastChatReader{
 return {
  read:(actor,id)=>db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor]);
   return (await tx.query<{result:LinkCastChat|null}>(
    'SELECT link.read_cast_chat($1) AS result',[id],
   )).rows[0]?.result??null;
  }),
 };
}

import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import type {ProfessionalDetails} from '../domain/professionalDetails.ts';

import type {PassportDetailsRepository} from '../application/details.ts';

const fields='about,skills,portfolio,availability';
export function makePgPassportDetails(db:TransactionalDatabase):PassportDetailsRepository{
 function owner<T>(actor:VerifiedActor,query:(tx:DatabaseTransaction)=>Promise<T>){
  return db.transaction(async tx=>{
   await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor.accountId]);
   return query(tx);
  });
 }
 return {
  read:actor=>owner(actor,async tx=>(await tx.query<ProfessionalDetails>(
   `SELECT ${fields} FROM passport.professional_details WHERE account_id=$1`,[actor.accountId])).rows[0]??null),
  save:(actor,input)=>owner(actor,async tx=>(await tx.query<ProfessionalDetails>(`
   INSERT INTO passport.professional_details(account_id,${fields})
   SELECT p.account_id,$2,$3,$4,$5 FROM passport.profiles p WHERE p.account_id=$1
   ON CONFLICT(account_id) DO UPDATE SET about=EXCLUDED.about, skills=EXCLUDED.skills, portfolio=EXCLUDED.portfolio, availability=EXCLUDED.availability
   RETURNING ${fields}`,[actor.accountId,input.about,input.skills,input.portfolio,input.availability])).rows[0]??null),
 };
}

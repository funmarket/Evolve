import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import type {OriginRepository} from '../application/originRegistration.ts';
import type {OriginCertificate} from '../domain/originCertificate.ts';

export function makePgOriginRepository(db:TransactionalDatabase):OriginRepository {
  function forActor<T>(actor:VerifiedActor,operation:(tx:DatabaseTransaction)=>Promise<T>){
    return db.transaction(async tx=>{
      await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor.accountId]);
      return operation(tx);
    });
  }
  return {
    issue:(actor,project,input)=>forActor(actor,async tx=>{
      // Separate Lock namespace. Serialize the sequence even before the first row exists.
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 668821))',[project]);
      const {rows:[cursor]}=await tx.query<{version:number;at:string|Date}>(`
        SELECT COALESCE(MAX(version),0) AS version, date_trunc('milliseconds',statement_timestamp()) AS at
        FROM origin_lock.receipts WHERE project_id=$1 AND owner_account_id=$2`,[project,actor.accountId]);
      if(!cursor||cursor.version!==input.expectedVersion||cursor.version>=2147483646)return {kind:'conflict'};
      const cert=input.issue(new Date(cursor.at).toISOString(),cursor.version+1);
      await tx.query(`INSERT INTO origin_lock.receipts
        (certificate_id,project_id,forge_revision,owner_account_id,version,issued_at,fingerprint,salt,certificate)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [cert.certificateId,project,input.forgeRevision,actor.accountId,cert.version,cert.issuedAt,input.fingerprint,input.salt,JSON.stringify(cert)],
      );
      return {kind:'issued',certificate:cert};
    }),
    list:(actor,project,before)=>forActor(actor,async tx=>{
      const {rows}=await tx.query<{certificate:OriginCertificate;version:number}>(`
        SELECT certificate,version FROM origin_lock.receipts
        WHERE project_id=$1 AND owner_account_id=$2 AND ($3::int IS NULL OR version<$3)
        ORDER BY version DESC LIMIT 31`,[project,actor.accountId,before]);
      const items=rows.slice(0,30);
      return {items:items.map(row=>row.certificate),nextBefore:rows.length>30?(items.at(-1)?.version??null):null};
    }),
  };
}

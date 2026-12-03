import {lockShareTransition} from './lockShareTransition.ts';
import {randomUUID} from 'node:crypto';
import type {DatabaseTransaction,TransactionalDatabase} from '../../../database/transaction.ts';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import type {OriginCertificate} from '../domain/originCertificate.ts';

export const shareActions=['request','grant','decline','revoke'] as const;
export type ShareAction=typeof shareActions[number];
type ShareState='offered'|'requested'|'granted'|'declined'|'revoked';
type ShareRow={id:string;state:ShareState;changed_at:Date|string;allow_funding:boolean};
type OwnerRow=ShareRow&{recipient_account_id:string;certificate_id:string};
function view(row:ShareRow){return {id:row.id,state:row.state,changedAt:new Date(row.changed_at).toISOString(),allowFunding:row.allow_funding};}

export function makePgOriginShares(db:TransactionalDatabase){
  function asActor<T>(actor:VerifiedActor,action:(tx:DatabaseTransaction)=>Promise<T>){
    return db.transaction(async tx=>{
      await tx.query("SELECT set_config('evolve.actor_id',$1,true)",[actor.accountId]);
      return action(tx);
    });
  }
  return {
    offer:(actor:VerifiedActor,projectId:string,certificateId:string,recipient:string,allowFunding=false)=>asActor(actor,async tx=>{
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 731193))',[projectId]);
      const {rows}=await tx.query<ShareRow>(`
        INSERT INTO origin_lock.shares(id,certificate_id,owner_account_id,recipient_account_id,allow_funding)
        SELECT $1,r.certificate_id,r.owner_account_id,a.id,$6
        FROM origin_lock.receipts r JOIN identity.accounts a ON a.id=$5 AND a.state='active'
        WHERE r.project_id=$2 AND r.certificate_id=$3 AND r.owner_account_id=$4 AND a.id<>$4
          AND (SELECT count(*) FROM origin_lock.shares existing
               JOIN origin_lock.receipts owned ON owned.certificate_id=existing.certificate_id
               WHERE owned.project_id=$2 AND existing.owner_account_id=$4
                 AND existing.state IN ('offered','requested','granted'))<25
        ON CONFLICT (certificate_id,recipient_account_id) WHERE state IN ('offered','requested','granted') DO NOTHING
        RETURNING id,state,changed_at,allow_funding`,
        [randomUUID(),projectId,certificateId,actor.accountId,recipient,allowFunding]);
      return rows[0]?view(rows[0]):null;
    }),
    inbox:(actor:VerifiedActor)=>asActor(actor,async tx=>{
      const {rows}=await tx.query<ShareRow>(`SELECT id,state,changed_at,allow_funding FROM origin_lock.shares
       WHERE recipient_account_id=$1 AND state IN ('offered','requested','granted')
       ORDER BY changed_at DESC,id DESC LIMIT 50`,[actor.accountId]);
      return rows.map(view);
    }),
    byProject:(actor:VerifiedActor,project:string)=>asActor(actor,async tx=>{
      const {rows}=await tx.query<OwnerRow>(`SELECT s.id,s.state,s.changed_at,s.allow_funding,s.certificate_id,s.recipient_account_id
       FROM origin_lock.shares s JOIN origin_lock.receipts r ON r.certificate_id=s.certificate_id
       WHERE r.project_id=$1 AND s.owner_account_id=$2
       ORDER BY (s.state IN ('offered','requested','granted')) DESC,s.changed_at DESC,s.id DESC LIMIT 50`,[project,actor.accountId]);
      return rows.map(row=>({...view(row),certificateId:row.certificate_id,recipientAccountId:row.recipient_account_id}));
    }),
    transition:(actor:VerifiedActor,id:string,action:ShareAction)=>asActor(actor,async tx=>{
      await lockShareTransition(tx,id);
      const states={request:'requested',grant:'granted',decline:'declined',revoke:'revoked'} as const;
      const {rows}=await tx.query<ShareRow>(`
       UPDATE origin_lock.shares SET state=$1,changed_at=statement_timestamp()
       WHERE id=$2 AND ( (recipient_account_id=$3 AND state='offered' AND $1 IN ('requested','declined')) OR
        (owner_account_id=$3 AND ((state='requested' AND $1 IN ('granted','declined','revoked')) OR
            (state IN ('offered','granted') AND $1='revoked'))) )
       RETURNING id,state,changed_at,allow_funding`,[states[action],id,actor.accountId]);
      return rows[0]?view(rows[0]):null;
    }),
    verify:(actor:VerifiedActor,id:string)=>asActor(actor,async tx=>{
      const {rows}=await tx.query<{receipt:OriginCertificate|null}>(
        'SELECT origin_lock.verify_granted_receipt($1) AS receipt',[id]);
      return rows[0]?.receipt??null;
    }),
    audit:(actor:VerifiedActor,id:string)=>asActor(actor,async tx=>{
      const {rows}=await tx.query<{state:ShareState;occurred_at:Date|string}>(`
       SELECT state,occurred_at FROM origin_lock.share_events WHERE share_id=$1 ORDER BY event_id`,[id]);
      return rows.map(row=>({state:row.state,at:new Date(row.occurred_at).toISOString()}));
    }),
  };
}
export type OriginShares=ReturnType<typeof makePgOriginShares>;

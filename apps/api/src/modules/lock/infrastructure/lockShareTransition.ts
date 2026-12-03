import type {DatabaseTransaction} from '../../../database/transaction.ts';

// Only this Lock boundary defines grant mutation and consumption serialization.
export async function lockShareTransition(tx:DatabaseTransaction,shareId:string){
 await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 731194))',[shareId]);
}

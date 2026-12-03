import type {DatabaseTransaction} from '../../../database/transaction.ts';
import type {MediaAsset} from '../domain/policy.ts';

export type AvatarReferences={
 lockOwner(tx:DatabaseTransaction,owner:string):Promise<{current:string|null}|null>;
 current(tx:DatabaseTransaction,owner:string):Promise<string|null>;
 set(tx:DatabaseTransaction,owner:string,asset:string|null):Promise<void>;
};
export type Claim={id:string;owner:string;lease:string};
export type AvatarRepository={
 reserve(owner:string):Promise<MediaAsset|null>;
 activate(owner:string,id:string):Promise<boolean>;
 current(owner:string):Promise<MediaAsset|null>;
 retireReservation(owner:string,id:string):Promise<void>;
 detach(owner:string):Promise<boolean>;
 claimCleanup():Promise<Claim[]>;
 finishCleanup(claim:Claim):Promise<boolean>;
};

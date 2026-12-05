import type {LinkCastChat} from '../../link/application/castChat.ts';

export type CastAvailability={count:number;nextExpiry:string|null};
export type FloatingBottle={id:string;expiresAt:string};
export type CastReceipt={id:string;createdAt:string;expiresAt:string};
export type CastLaunch=CastReceipt|{conflict:true}|{limit:true};

export interface CastPool {
 /** Internal only. Actor must come from the canonical verified Identity service. */
 availability(actor:string):Promise<CastAvailability|null>;
 floating(actor:string):Promise<FloatingBottle[]|null>;
 launch(actor:string,body:string,nonce:string):Promise<CastLaunch|null>;
 pickUp(actor:string,bottleId:string):Promise<LinkCastChat|null>;
}

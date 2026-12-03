import type {VerifiedActor} from '../../identity/verifiedActor.ts';

export type ConsentInput={
  project:string;recipient:string;role:string;statement:string;allowHiring:boolean;consent:boolean;
};
export type Profile={displayName:string;headline:string};
export type CreditProjection={id:string;displayName:string|null;role:string;statement:string;allowHiring:boolean};
export type PassportRepository={
  profile(actor:VerifiedActor):Promise<Profile|null>;
  saveProfile(actor:VerifiedActor,profile:Profile):Promise<Profile|null>;
  issue(actor:VerifiedActor,source:{id:string;revision:number},input:ConsentInput):Promise<{id:string}|null>;
  own(actor:VerifiedActor):Promise<(CreditProjection&{withdrawn:boolean;recipient:string;project:string})[]>;
  inbox(actor:VerifiedActor):Promise<CreditProjection[]>;
  withdraw(actor:VerifiedActor,id:string):Promise<boolean>;
  contact(actor:VerifiedActor,id:string,note:string):Promise<{id:string}|null>;
  inquiries(actor:VerifiedActor):Promise<{id:string;note:string;at:string;sent:boolean}[]>;
};
type ClosedProjectRead=(actor:VerifiedActor,id:string)=>Promise<{id:string;revision:number;closeReason:string|null}|null>;

export function makePassportService(repo:PassportRepository,project:ClosedProjectRead){
 return {
  profile:repo.profile, saveProfile:repo.saveProfile, own:repo.own,
  inbox:repo.inbox, withdraw:repo.withdraw, contact:repo.contact, inquiries:repo.inquiries,
  async share(actor:VerifiedActor,input:ConsentInput){
   if(input.consent!==true||actor.accountId===input.recipient)return null;
   const source=await project(actor,input.project);
   if(!source?.closeReason)return null;
   return repo.issue(actor,source,input);
  },
 };
}
export type PassportService=ReturnType<typeof makePassportService>;

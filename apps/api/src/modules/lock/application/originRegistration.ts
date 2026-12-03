import {randomBytes,randomUUID} from 'node:crypto';
import type {VerifiedActor} from '../../identity/verifiedActor.ts';
import {commitToDigest,type makeOriginSigner,type OriginCertificate} from '../domain/originCertificate.ts';

export type SourceProject={id:string;revision:number};
export type ReceiptPage={items:OriginCertificate[];nextBefore:number|null};
export type RegisterInput={fingerprint:string;expectedVersion:number};
type IssuanceResult={kind:'issued';certificate:OriginCertificate}|{kind:'conflict'};
export type IssueDetails={
  forgeRevision:number;fingerprint:string;salt:string;expectedVersion:number;
  issue:(at:string,version:number)=>OriginCertificate;
};
export type OriginRepository={
  issue(actor:VerifiedActor,projectId:string,input:IssueDetails):Promise<IssuanceResult>;
  list(actor:VerifiedActor,projectId:string,before:number|null):Promise<ReceiptPage>;
};
export type OwnerProjectRead=(actor:VerifiedActor,id:string)=>Promise<SourceProject|null>;

export function makeOriginService(repo:OriginRepository,readProject:OwnerProjectRead,signer:ReturnType<typeof makeOriginSigner>) {
  return {
    async register(actor:VerifiedActor, id:string, input:RegisterInput):Promise<IssuanceResult|null> {
      const project=await readProject(actor,id);
      if(!project)return null;
      const certificateId=randomUUID(), salt=randomBytes(32).toString('hex');
      const commitment=commitToDigest(input.fingerprint,salt);
      return repo.issue(actor,project.id,{
        forgeRevision:project.revision,fingerprint:input.fingerprint,salt,expectedVersion:input.expectedVersion,
        issue:(issuedAt,version)=>signer.issue({certificateId,version,issuedAt,mode:'explicit_fingerprint',commitment}),
      });
    },
    async list(actor:VerifiedActor,id:string,before:number|null):Promise<ReceiptPage|null> {
      const project=await readProject(actor,id);
      return project?repo.list(actor,project.id,before):null;
    },
  };
}
export type OriginService=ReturnType<typeof makeOriginService>;

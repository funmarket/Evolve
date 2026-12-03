export interface RepresentationProof {method:'official_company_contact'|'independent_official_domain';reference:string}
export type VerificationDecision='approve'|'reject'|'revoke';
export interface RegistryEvidence{
 companyId:string;
 jurisdiction:string;
 registryReference:string;
 registryUrl:string;
}
export interface VerificationCase {
 id:string;
 companyId:string;
 legalName:string;
 jurisdiction:string;
 registryReference:string;
 registryUrl:string;
 state:'pending'|'approved'|'rejected'|'revoked';
}
export interface VerificationRepository{
 overview(actor:string):Promise<{canReview:boolean;cases:VerificationCase[]}>;
 reviewQueue(actor:string):Promise<VerificationCase[]|null>;
 submit(actor:string,evidence:RegistryEvidence):Promise<{id:string}|null>;
 decide(actor:string,id:string,action:VerificationDecision,reason:string,authority:RepresentationProof|null):Promise<boolean>;
}

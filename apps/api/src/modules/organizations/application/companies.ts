import type {RepresentativeAction,RepresentativeState} from '../domain/organizationPolicy.ts';
export interface CompanyInput {name:string;summary:string}
export interface PrivateCompany extends CompanyInput {
 id:string;
 visibility:'private';
 verification:'unverified'|'verified';
 role:'owner'|'representative';
}
export interface CompanyInvitation{
 id:string;
 companyId:string;
 companyName:string;
 recipient:string;
 direction:'received'|'sent';
 state:RepresentativeState;
}
export interface Organizations {
 list(actor:string):Promise<{companies:PrivateCompany[];invitations:CompanyInvitation[]}>;
 get(actor:string,company:string):Promise<PrivateCompany|null>;
 create(actor:string,input:CompanyInput):Promise<PrivateCompany>;
 update(actor:string,company:string,input:CompanyInput):Promise<PrivateCompany|null>;
 invite(actor:string,company:string,recipient:string):Promise<CompanyInvitation|null>;
 transition(actor:string,id:string,action:RepresentativeAction):Promise<CompanyInvitation|null>;
}

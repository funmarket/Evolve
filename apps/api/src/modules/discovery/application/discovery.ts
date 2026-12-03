import type {ReviewerTeaser,TeaserConsent} from '../domain/teasers.ts';
export interface OwnTeaser extends ReviewerTeaser{
 projectId:string;
 organizationId:string;
 withdrawn:boolean;
}
export interface PermissionedDiscovery {
 own(actor:string):Promise<OwnTeaser[]>;
 review(actor:string,organizationId:string,category:ReviewerTeaser['category']|null):Promise<ReviewerTeaser[]>;
 consent(actor:string,projectId:string,organizationId:string,fields:TeaserConsent):Promise<OwnTeaser|null>;
 withdraw(actor:string,id:string):Promise<boolean>;
}

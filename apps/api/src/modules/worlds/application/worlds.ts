export type WorldCursor={time:string;id:string};
export type WorldView='catalog'|'mine'|'applications'|'world'|'requests';
export type WorldVisibility='public'|'private';
export type MembershipDecision='approve'|'decline'|'revoke';
export interface WorldsService {
 read(actor:string,view:WorldView,world?:string,cursor?:WorldCursor|null):Promise<unknown>;
 create(actor:string,name:string,summary:string,visibility:WorldVisibility):Promise<unknown>;
 manageInvite(actor:string,world:string,issue:boolean):Promise<unknown>;
 request(actor:string,world:string|null,code:string|null,note:string):Promise<unknown>;
 decide(actor:string,world:string,request:string,decision:MembershipDecision):Promise<unknown>;
}

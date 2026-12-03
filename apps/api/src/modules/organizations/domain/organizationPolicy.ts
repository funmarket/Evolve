export type RepresentativeState='pending'|'active'|'declined'|'revoked';
export type RepresentativeAction='accept'|'decline'|'revoke';
export interface RepresentativeInvitation{
 owner:string;
 recipient:string;
 state:RepresentativeState;
}
export interface CompanyMembership{
 role:'owner'|'representative';
 state:RepresentativeState;
}
export function companyCapabilities(member:CompanyMembership|null) {
 const active=member?.state==='active';
 const owner=active&&member.role==='owner';
 const representative=active&&member.role==='representative';
 return {readPrivate:owner||representative,editPrivate:owner,manageRepresentatives:owner};
}
export function decideRepresentativeTransition(invitation:RepresentativeInvitation,actor:string,action:RepresentativeAction):RepresentativeState|null {
 if(!actor||invitation.owner===invitation.recipient)return null;
 if(action==='accept'||action==='decline'){
  if(invitation.state!=='pending'||actor!==invitation.recipient)return null;
  return action==='accept'?'active':'declined';
 }
 if(action==='revoke'&&actor===invitation.owner&&(invitation.state==='pending'||invitation.state==='active'))return 'revoked';
 return null;
}

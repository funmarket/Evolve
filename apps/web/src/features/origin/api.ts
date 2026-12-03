import {privateApi} from '../../auth/privateApi.ts';
export type Receipt={format:string;certificateId:string;version:number;issuedAt:string;mode:string;keyId:string;commitment:string;signature:string};
export type ShareState='offered'|'requested'|'granted'|'declined'|'revoked';
export type Action='request'|'grant'|'decline'|'revoke';
export type Share={id:string;state:ShareState;changedAt:string;allowFunding:boolean};
type OwnerShare=Share&{recipientAccountId:string;certificateId:string};
const path='/api/v1/origin/';
const authPost=<T>(url:string,user:string,value:unknown,signal:AbortSignal)=>privateApi<T>(path+url,user,{method:'POST',body:JSON.stringify(value),signal});
const authGet=<T>(url:string,user:string,signal:AbortSignal)=>privateApi<T>(path+url,user,{signal});
const id=encodeURIComponent;
export const originApi={
  list:(project:string,user:string,signal:AbortSignal,before?:number)=>authGet<{items:Receipt[];nextBefore:number|null}>(id(project)+(before?'?before='+before:''),user,signal),
  register:(project:string,user:string,fingerprint:string,expectedVersion:number,signal:AbortSignal)=>
    authPost<Receipt>(id(project),user,{fingerprint,expectedVersion},signal),
  ownerShares:(project:string,user:string,signal:AbortSignal)=>authGet<OwnerShare[]>(id(project)+'/shares',user,signal),
  offer:(project:string,user:string,certificateId:string,recipientAccountId:string,allowFunding:boolean,signal:AbortSignal)=>
    authPost<Share>(id(project)+'/shares',user,{certificateId,recipientAccountId,allowFunding},signal),
  inbox:(user:string,signal:AbortSignal)=>authGet<{accountRef:string;items:Share[]}>('inbox',user,signal),
  transition:(share:string,user:string,action:Action,signal:AbortSignal)=>
    authPost<Share>('shares/'+id(share)+'/transition',user,{action},signal),
  verify:(share:string,user:string,signal:AbortSignal)=>authGet<Receipt>('shares/'+id(share)+'/verify',user,signal),
  audit:(share:string,user:string,signal:AbortSignal)=>authGet<{state:ShareState;at:string}[]>('shares/'+id(share)+'/audit',user,signal),
};
export const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function downloadReceipt(receipt:Receipt){
  const url=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'}));
  const a=document.createElement('a');
  a.href=url;a.download='ORIGIN-'+receipt.certificateId+'.json';document.body.append(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

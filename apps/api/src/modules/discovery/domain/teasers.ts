const categories=['software','design','games','education','other'] as const;
const stages=['concept','prototype','ready'] as const;
type Category=typeof categories[number];
type Stage=typeof stages[number];
export interface TeaserFields {title:string;summary:string;category:Category;stage:Stage}
export interface TeaserConsent extends TeaserFields {consent:true}
export interface ReviewerTeaser extends TeaserFields {id:string}
export interface TeaserAccess{
 listing:'active'|'withdrawn';
 project:'draft'|'closed'|'archived';
 creator:'active'|'suspended'|'closed';
 organization:'active'|'inactive';
 membership:'active'|'pending'|'declined'|'revoked'|'none';
 consent:'current'|'none';
}
function member<T extends string>(allowed:readonly T[],value:unknown):value is T{
 return typeof value==='string'&&(allowed as readonly string[]).includes(value);
}
function field(value:unknown,max:number):string|null{
 if(typeof value!=='string')return null;
 const text=value.trim();
 return text&&[...text].length<=max&&!/[\u0000-\u001f\u007f]/u.test(text)?text:null;
}
export function readTeaserConsent(input:unknown):TeaserConsent|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const row=input as Record<string,unknown>;
 const keys=['title','summary','category','stage','consent'];
 if(Object.keys(row).length!==keys.length||!keys.every(k=>Object.hasOwn(row,k))||row.consent!==true)return null;
 const title=field(row.title,100),summary=field(row.summary,450);
 if(!title||!summary||!member(categories,row.category)||!member(stages,row.stage))return null;
 return {title,summary,category:row.category,stage:row.stage,consent:true};
}
export function mayReadTeaser(value:TeaserAccess):boolean{
 return value.listing==='active'&&value.project==='draft'&&value.creator==='active'&&
  value.organization==='active'&&value.membership==='active'&&value.consent==='current';
}
export function projectTeaser(value:ReviewerTeaser):ReviewerTeaser{
 return {id:value.id,title:value.title,summary:value.summary,category:value.category,stage:value.stage};
}

export function categoryFilter(value:unknown):Category|null{return member(categories,value)?value:null;}

export const professionalAvailability=['open','limited','not_available'] as const;
export type ProfessionalAvailability=typeof professionalAvailability[number];
export type ProfessionalDetails={about:string;skills:string[];portfolio:string[];availability:ProfessionalAvailability|null};

function list(input:unknown,count:number,max:number,normalize:(value:string)=>string|null){
 if(!Array.isArray(input)||input.length>count)return null;
 const result:string[]=[];
 for(const item of input){
  if(typeof item!=='string'||/[\u0000-\u001f\u007f]/u.test(item))return null;
  const s=item.trim();
  if(!s||[...s].length>max)return null;
  const value=normalize(s);
  if(!value||result.includes(value))return null;
  result.push(value);
 }
 return result;
}
function portfolioUrl(value:string){
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>300)return null;
  if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname))return null;
  return u.href;
 }catch{return null;}
}
export function parseProfessionalDetails(input:Record<string,unknown>):ProfessionalDetails|null{
 if(Object.keys(input).length!==4||!['about','skills','portfolio','availability'].every(k=>Object.hasOwn(input,k)))return null;
 const {about,skills,portfolio,availability}=input;
 if(typeof about!=='string'||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(about)||[...about.trim()].length>800)return null;
 const tags=list(skills,12,40,s=>s);
 const links=list(portfolio,4,300,portfolioUrl);
 const selected=professionalAvailability.find(a=>a===availability);
 if(!tags||!links||new Set(tags.map(s=>s.normalize('NFKC').toLowerCase())).size!==tags.length||(!selected&&availability!==null))return null;
 return {about:about.trim(),skills:tags,portfolio:links,availability:selected??null};
}

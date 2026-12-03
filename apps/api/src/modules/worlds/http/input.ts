import type {WorldCursor} from '../application/worlds.ts';
export const worldId=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const timestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export function text(v:unknown,max:number,allowEmpty=false){
 if(typeof v!=='string')return null;
 const value=v.replace(/\r\n?/g,'\n').trim();
 return (allowEmpty||value.length>0)&&[...value].length<=max&&!/[\x00-\x08\x0B-\x1F\x7F-\x9F\uD800-\uDFFF]/u.test(value)?value:null;
}
export async function json(req:Request,keys:string[]):Promise<Record<string,unknown>|null>{
 if(req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json'||!req.body)return null;
 const reader=req.body.getReader(),buffer=new Uint8Array(4096);let size=0;
 try{
  for(;;){
   const chunk=await reader.read();if(chunk.done)break;
   if(size+chunk.value.length>buffer.length){void reader.cancel().catch(()=>{});return null;}
   buffer.set(chunk.value,size);size+=chunk.value.length;
  }
  const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)));
  return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k))?value:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export function pageCursor(url:URL):WorldCursor|null|false{
 const pairs=[...url.searchParams];if(!pairs.length)return null;
 if(pairs.length!==1||pairs[0]?.[0]!=='cursor')return false;
 const [time,id,extra]=pairs[0][1].split('~');
 if(!time||!id||extra!==undefined||!timestamp.test(time)||!worldId.test(id))return false;
 const date=new Date(time);
 return Number.isFinite(date.getTime())&&date.toISOString()===time?{time,id:id.toLowerCase()}:false;
}

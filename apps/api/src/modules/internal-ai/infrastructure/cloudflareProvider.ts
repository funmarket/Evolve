import type {InternalAIProvider} from '../application/internalAI.ts';
import {internalAIPath,parseWorkerJob,parseWorkerResult} from '../domain/protocol.ts';

type Transport=(url:URL,init:RequestInit)=>Promise<Response>;

export function makeCloudflareProvider(rawUrl:string|undefined,token:string|undefined,fetcher:Transport=fetch):InternalAIProvider|null {
  if (!rawUrl||!token||!/^[a-zA-Z0-9_-]{43,128}$/.test(token))return null;
  let url:URL;
  try {url=new URL(rawUrl);} catch {return null;}
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||
     !/^evolve\.[a-z0-9][a-z0-9-]{0,62}\.workers\.dev$/.test(url.hostname)||
     url.pathname!==internalAIPath)return null;
  return {async run(input){
    const job=parseWorkerJob(input);
    if(!job)throw new Error('AI input refused');
    const response=await fetcher(url,{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(job),signal:AbortSignal.timeout(22000),redirect:'error',
      cache:'no-store',credentials:'omit',
    });
    if(!response.ok)throw new Error('AI provider unavailable');
    const result=parseWorkerResult(await response.json(),job.task);
    if(!result)throw new Error('AI provider response invalid');
    return result;
  }};
}

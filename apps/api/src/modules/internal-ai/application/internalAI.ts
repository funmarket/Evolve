import {parseWorkerJob,parseWorkerResult,type EligibleSource,type JobOptions,type WorkerJob,type WorkerResult,type Language} from '../domain/protocol.ts';

type Owner='social'|'messaging'|'forge'|'discovery';
type SourceRequest={owner:Owner;sourceId:string};
export type InternalAIRequest=SourceRequest&JobOptions;
export type RecordVersion={kind:EligibleSource['kind'];field:EligibleSource['field'];revision:string};
type ResolvedSource={record:RecordVersion;source:EligibleSource};

/** Resolve with live ownership, ACL, consent, and classification checks. Never read from caller-supplied text. */
export interface InternalAISourceResolver {
  resolve(ref:SourceRequest):Promise<ResolvedSource|null>;
}
export interface InternalAIProvider {
  run(job:WorkerJob):Promise<WorkerResult>;
}

type LocaleProjection=Extract<WorkerResult,{task:'translate'}>&{original:string;sourceLanguage:Language;targetLanguage:Language};
type AdvisoryResult=Exclude<WorkerResult,{task:'translate'}>|LocaleProjection;
type Outcome={ok:true;advisory:true;record:RecordVersion;result:AdvisoryResult}|
  {ok:false;reason:'unauthorized_input'|'provider_unavailable'|'source_unavailable'};

const kindByOwner={social:'post',messaging:'message',forge:'project',discovery:'opportunity'} as const;
export function makeInternalAI(resolver:InternalAISourceResolver,provider:InternalAIProvider) {
  return {async run(input:InternalAIRequest):Promise<Outcome>{
    if(!input||!Object.hasOwn(kindByOwner,input.owner)||typeof input.sourceId!=='string'||
       !/^[a-zA-Z0-9:_-]{1,128}$/.test(input.sourceId))return {ok:false,reason:'unauthorized_input'};
    // Deliberately pass only the locator; the browser cannot supply text or assert policy flags.
    let permitted:ResolvedSource|null;
    try{permitted=await resolver.resolve({owner:input.owner,sourceId:input.sourceId});}
    catch{return {ok:false,reason:'source_unavailable'};}
    if(!permitted||permitted.source.kind!==kindByOwner[input.owner]||
       permitted.record.kind!==permitted.source.kind||permitted.record.field!==permitted.source.field||
       typeof permitted.record.revision!=='string'||!permitted.record.revision.trim()){
      return {ok:false,reason:'unauthorized_input'};
    }
    const source=permitted.source;
    const job=parseWorkerJob(input.task==='translate'?
      {source,task:input.task,sourceLanguage:input.sourceLanguage,targetLanguage:input.targetLanguage}:
      {source,task:input.task});
    if(!job)return {ok:false,reason:'unauthorized_input'};
    try {
      const result=parseWorkerResult({advisory:true,result:await provider.run(job)},job.task);
      if(!result)return {ok:false,reason:'provider_unavailable'};
      if(result.task==='translate'&&job.task==='translate'){
        return {ok:true,advisory:true,record:permitted.record,result:{
          ...result,original:source.text,sourceLanguage:job.sourceLanguage,targetLanguage:job.targetLanguage,
        }};
      }
      if(result.task!=='translate'&&result.task===job.task){
        return {ok:true,advisory:true,record:permitted.record,result};
      }
    } catch { /* provider internals, request and output never enter application logs */ }
    return {ok:false,reason:'provider_unavailable'};
  }};
}

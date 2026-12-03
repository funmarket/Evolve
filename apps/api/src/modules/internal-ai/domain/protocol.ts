/** Wire contract shared by the backend and Worker. Only the domain source resolver can confer authority. */
export const internalAIPath='/v1/internal-ai';

const fields = {
  post:'body',
  message:'text',
  project:'public_description',
  opportunity:'public_description',
} as const;
export type SourceKind=keyof typeof fields;
export type EligibleSource = {
  [K in SourceKind]: {
    kind:K; field:(typeof fields)[K];
    classification:'non_confidential'; visibility:'public'|'consented';
    consent:'granted'; state: K extends 'message' ? 'sent' : 'published'; text:string;
  }
}[SourceKind];

const languages=['ar','de','en','es','fa','fr','it','ja','ko','nl','pt','ru','tr','uk','zh'] as const;
export type Language=(typeof languages)[number];
const categories=['work','learning','community','funding','design','engineering','other'] as const;
const flags=['possible_spam','possible_scam','suspicious_link_request'] as const;
export type Category=(typeof categories)[number];
export type Flag=(typeof flags)[number];
export type JobOptions={task:'translate';sourceLanguage:Language;targetLanguage:Language}|{task:'language'|'embed'|'categorize'};
export type WorkerJob=JobOptions&{source:EligibleSource};
type WorkerInference =
  | {task:'language';language:Language|'und'}
  | {task:'translate';translated:string}
  | {task:'embed';vector:number[]}
  | {task:'categorize';category:Category;signals:Flag[]};
export type WorkerResult = WorkerInference & {model:string};

export function oneOf<T extends string>(items:readonly T[],value:unknown):value is T {
  return typeof value==='string' && items.some(item=>item===value);
}

export function object(value:unknown):value is Record<string,unknown> {
  return value!==null&&typeof value==='object'&&!Array.isArray(value) &&
    [Object.prototype,null].includes(Object.getPrototypeOf(value));
}
function only(value:Record<string,unknown>,keys:readonly string[]):boolean {
  const actual=Object.keys(value);
  return actual.length===keys.length&&actual.every(key=>keys.includes(key));
}
function utf8(value:string):number { return new TextEncoder().encode(value).length; }

export function allowedLanguage(language:unknown): language is Language {return oneOf(languages,language);}
export function category(value:unknown): value is Category {return oneOf(categories,value);}
export function signal(value:unknown): value is Flag {return oneOf(flags,value);}

export function parseWorkerJob(value:unknown):WorkerJob|null {
  if(!object(value)||!object(value.source))return null;
  const s=value.source;
  if(!only(s,['kind','field','classification','visibility','consent','state','text']) ||
    typeof s.kind!=='string'||!Object.hasOwn(fields,s.kind)||s.field!==fields[s.kind as SourceKind] ||
    s.classification!=='non_confidential'||s.consent!=='granted' ||
    (s.visibility!=='public'&&s.visibility!=='consented') ||
    (s.kind==='project'&&s.visibility!=='public') ||
    (s.kind==='message'&&(s.state!=='sent'||s.visibility!=='consented')) ||
    (s.kind!=='message'&&s.state!=='published') ||
    typeof s.text!=='string'||!s.text.trim()||s.text.includes('\u0000'))return null;

  const source=s as EligibleSource;
  if(value.task==='translate'){
    if(!only(value,['source','task','sourceLanguage','targetLanguage']) ||
       !allowedLanguage(value.sourceLanguage)||!allowedLanguage(value.targetLanguage) ||
       value.sourceLanguage===value.targetLanguage||utf8(s.text)>1200)return null;
    return {task:'translate',source,sourceLanguage:value.sourceLanguage,targetLanguage:value.targetLanguage};
  }
  if(!only(value,['source','task'])||!oneOf(['language','embed','categorize'] as const,value.task)||
    utf8(s.text)>(value.task==='embed'?4096:1800))return null;
  return {task:value.task,source};
}

export function parseWorkerResult(value:unknown,expected:WorkerJob['task']):WorkerResult|null {
  if(!object(value)||!only(value,['advisory','result'])||value.advisory!==true||!object(value.result))return null;
  const r=value.result;
  if(r.task!==expected||typeof r.model!=='string'||!/^[a-z0-9@./_-]{1,100}$/i.test(r.model))return null;
  const model=r.model;
  switch(expected){
    case 'language':
      return only(r,['task','model','language'])&&(r.language==='und'||allowedLanguage(r.language))?
        {task:expected,model,language:r.language}:null;
    case 'translate':
      return only(r,['task','model','translated'])&&typeof r.translated==='string'&&!!r.translated.trim()&&
        !r.translated.includes('\u0000')&&utf8(r.translated)<=4800?
        {task:expected,model,translated:r.translated}:null;
    case 'embed':
      return only(r,['task','model','vector'])&&Array.isArray(r.vector)&&r.vector.length===1024&&
        r.vector.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=100)?
        {task:expected,model,vector:r.vector}:null;
    case 'categorize':
      return only(r,['task','model','category','signals'])&&category(r.category)&&Array.isArray(r.signals)&&
        r.signals.length<=flags.length&&r.signals.every(signal)&&r.signals.length===new Set(r.signals).size?
        {task:expected,model,category:r.category,signals:r.signals}:null;
  }
}

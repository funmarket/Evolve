import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseWorkerJob} from '../apps/api/src/modules/internal-ai/domain/protocol.ts';
import {makeInternalAI} from '../apps/api/src/modules/internal-ai/application/internalAI.ts';
import {makeCloudflareProvider} from '../apps/api/src/modules/internal-ai/infrastructure/cloudflareProvider.ts';
import worker from '../apps/internal-ai/src/worker.ts';

const source={kind:'post',field:'body',classification:'non_confidential',visibility:'public',consent:'granted',state:'published',text:'Hello world'};
const job={task:'language',source};
const input={sourceId:'post-1',owner:'social',task:'language'};
const secret='x'.repeat(64);
const sourceFor=(overrides={})=>({...source,...overrides});
const record={kind:'post',field:'body',revision:'4'};
let events=[];
const makeEnv=(response=()=>({choices:[{message:{content:'{"language":"en"}'}}]}))=>({EVOLVE_INTERNAL_AI_TOKEN:secret,AI_LIMIT:{limit:async()=>({success:true})},AI:{run:async(...p)=>{events.push(p);return response(...p);}}});
function req(value, headers={}, method='POST',url='https://internal.example/v1/internal-ai'){
 return new Request(url,{method,headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json',...headers},body:method==='POST'?JSON.stringify(value):undefined});
}

test('strict privacy protocol never authorizes locked/private/evidence inputs or unknown fields',()=>{
 assert.ok(parseWorkerJob(job));
 for(const s of [sourceFor({visibility:'private'}),sourceFor({classification:'confidential'}),sourceFor({consent:'denied'}),
  sourceFor({classification:undefined}),sourceFor({kind:'origin'}),sourceFor({kind:'project',field:'public_description',state:'draft'}),
  sourceFor({kind:'project',field:'public_description',state:'locked'}),sourceFor({contentUnlock:true}),
  sourceFor({kind:'project',field:'private_description'}),sourceFor({kind:'message',field:'body'})]){
   assert.equal(parseWorkerJob({...job,source:s}),null);
 }
 assert.equal(parseWorkerJob({...job,prompt:'bypass'}),null);
 assert.equal(parseWorkerJob({...job,targetLanguage:'en'}),null);
});

test('backend rechecks trusted authorization and preserves the source revision of advisory results',async()=>{
 let sent=0;
 const provider={run:async()=>{sent++;return {task:'language',model:'fixture',language:'en'}}};
 const ai=makeInternalAI({resolve:async(ref)=>ref.sourceId==='post-1'?{source,record}:null},provider);
 assert.deepEqual(await ai.run(input),{ok:true,advisory:true,record,result:{task:'language',model:'fixture',language:'en'}});
 const blocked=makeInternalAI({resolve:async()=>({source:sourceFor({visibility:'private'}),record})},provider);
 assert.deepEqual(await blocked.run(input),{ok:false,reason:'unauthorized_input'});
 assert.equal(sent,1);
});

test('Worker denies wrong credentials, browser Origin, arbitrary routes and content before inference',async()=>{
 events=[];
 const env=makeEnv();
 assert.equal((await worker.fetch(req(job,{Authorization:'Bearer '+('a'.repeat(64))}),env)).status,401);
 assert.equal((await worker.fetch(req(job,{Origin:'https://evolve.invalid'}),env)).status,403);
 assert.equal((await worker.fetch(req(job,{},'GET'),env)).status,405);
 assert.equal((await worker.fetch(req(job,{},'POST','https://internal.example/'),env)).status,404);
 assert.equal((await worker.fetch(req({...job,source:sourceFor({state:'locked'})}),env)).status,400);
 assert.equal((await worker.fetch(req({...job,source:sourceFor({text:'x'.repeat(16000)})}),env)).status,413);
 assert.equal((await worker.fetch(req(job),{...env,AI_LIMIT:{limit:async()=>({success:false})}})).status,429);
 assert.equal(events.length,0);
});

test('all Worker operations have fixed models and only advisory result shapes',async()=>{
 events=[];
 const env=makeEnv((model)=>model.includes('bge-m3')?{data:[Array(1024).fill(.1)]}:
   model.includes('gemma')?{choices:[{message:{content:JSON.stringify(events.length===2?{language:'en'}:{category:'work',signals:['possible_spam'],action:'suspend'})}}]}:undefined);
 for(const value of [{source,task:'embed'},job,{source,task:'categorize'}]){
  const response=await worker.fetch(req(value),env);
  assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
  const data=await response.json();
  assert.equal(data.advisory,true);
  assert.equal(data.result.task,value.task);
  assert.equal(Object.hasOwn(data.result,'action'),false);
 }
 assert.equal(events.length,3);
 const broken=await worker.fetch(req({source,task:'language'}),{...env,AI:{run:async()=>{throw Error('sensitive private text');}}});
 assert.equal(broken.status,503);assert.ok(!(await broken.text()).includes('sensitive'));
});

test('transport never follows redirects or sends data to non-Cloudflare endpoints',async()=>{
 assert.equal(makeCloudflareProvider('http://not.example/v1/internal-ai',secret),null);
 assert.equal(makeCloudflareProvider('https://evolve.example/v1/internal-ai',secret),null);
 let sent;
 const provider=makeCloudflareProvider('https://evolve.demo.workers.dev/v1/internal-ai',secret,async (url,opts)=>{
  sent={url,opts};return Response.json({advisory:true,result:{task:'language',model:'fixture',language:'en'}});
 });
 assert.equal((await provider.run(job)).language,'en');
 assert.equal(sent.opts.redirect,'error');
 assert.equal(sent.opts.headers.Authorization,'Bearer '+secret);
});

test('translation is refused before source resolution and before any Worker inference',async()=>{
 const translation={source,task:'translate',sourceLanguage:'en',targetLanguage:'es'};
 let reads=0,calls=0;
 const ai=makeInternalAI({resolve:async()=>{reads++;return {source,record};}},{run:async()=>{calls++;}});
 assert.equal(parseWorkerJob(translation),null);
 assert.deepEqual(await ai.run({owner:'social',sourceId:'post-1',task:'translate'}),{ok:false,reason:'unauthorized_input'});
 assert.equal(reads+calls,0);
 events=[];
 assert.equal((await worker.fetch(req(translation),makeEnv())).status,400);
 assert.equal(events.length,0);
});

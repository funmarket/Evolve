import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makePgPassportRepository} from '../../apps/api/src/modules/passport/infrastructure/pgPassport.ts';
import {makePassportService} from '../../apps/api/src/modules/passport/application/credit.ts';
const db=new PGlite();
const creator={accountId:'11111111-1111-4111-8111-111111111111'};
const viewer={accountId:'22222222-2222-4222-8222-222222222222'};
const stranger={accountId:'33333333-3333-4333-8333-333333333333'};
const project='44444444-4444-4444-8444-444444444444';
let service, repo;
before(async()=>{
 for(const f of ['0001_identity_forge.sql','0002_supabase_runtime.sql','0003_forge_lifecycle.sql','0006_passport_credit.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+f, import.meta.url),'utf8'));
 }
 for(const a of [creator,viewer,stranger])await db.query('INSERT INTO identity.accounts(id) VALUES($1)',[a.accountId]);
 await db.query("INSERT INTO forge.projects(id,owner_account_id,title,summary) VALUES($1,$2,'PRIVATE X','PRIVATE Y')",[project,creator.accountId]);
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 repo=makePgPassportRepository(runtime);
 service=makePassportService(repo,async(a,p)=>{
  const {rows}=await db.query('SELECT id,revision,close_reason AS "closeReason" FROM forge.projects WHERE owner_account_id=$1 AND id=$2',[a.accountId,p]);
  return rows[0]??null;
 });
});
after(()=>db.close());
test('closed pitch alone emits no credit; named opt-in publishes only explicit approved role and text',async()=>{
 const input={project,recipient:viewer.accountId,role:'Designer',statement:'I designed the interface.',allowHiring:true,consent:true};
 assert.equal(await service.share(creator,input),null);
 await db.query("UPDATE forge.projects SET state='closed',close_reason='unsuccessful',revision=2 WHERE id=$1",[project]);
 assert.deepEqual(await service.inbox(viewer),[]);
 assert.equal(await service.share(stranger,{...input,recipient:creator.accountId}),null);
 await service.saveProfile(creator,{displayName:'Creator Alpha',headline:'Private headline'});
 const credit=await service.share(creator,input);
 assert.ok(credit?.id);
 const received=await service.inbox(viewer);
 assert.equal(received.length,1);assert.deepEqual(Object.keys(received[0]).sort(),['allowHiring','displayName','id','role','statement']);
 assert.equal(received[0].displayName,'Creator Alpha');
 assert.equal(JSON.stringify(received).includes('Private headline'),false);
 assert.equal(JSON.stringify(received).includes(project),false);
 assert.equal(JSON.stringify(received).includes('PRIVATE'),false);
 assert.equal(JSON.stringify(received).includes('unsuccessful'),false);
 assert.deepEqual(await service.inbox(stranger),[]);
 assert.equal(await service.withdraw(stranger,credit.id),false);
 assert.equal(await service.withdraw(creator,credit.id),true);
 assert.deepEqual(await service.inbox(viewer),[]);
});

test('hiring contact requires separately named consent and stops after withdrawal',async()=>{
 const result=await service.share(creator,{project,recipient:viewer.accountId,role:'Designer',statement:'Early product design',allowHiring:false,consent:true});
 assert.equal(await service.contact(viewer,result.id,'A hiring inquiry.'),null);
 await service.withdraw(creator,result.id);
 const open=await service.share(creator,{project,recipient:viewer.accountId,role:'Designer',statement:'Early product design',allowHiring:true,consent:true});
 assert.equal(await service.contact(stranger,open.id,'No access'),null);
 const sent=await service.contact(viewer,open.id,'I have a paid design opportunity.');
 assert.ok(sent?.id);
 assert.equal(await service.contact(viewer,open.id,'Duplicate'),null);
 assert.equal((await service.inquiries(creator))[0].note,'I have a paid design opportunity.');
 assert.deepEqual(await service.inquiries(stranger),[]);
 await service.withdraw(creator,open.id);
 assert.equal(await service.contact(viewer,open.id,'No more contact'),null);
});

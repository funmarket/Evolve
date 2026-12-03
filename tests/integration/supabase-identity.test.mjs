import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {makeSupabaseVerifier} from '../../apps/api/src/modules/identity/infrastructure/supabaseVerifier.ts';
import {makeIdentityResolver} from '../../apps/api/src/modules/identity/application/resolveActor.ts';
import {makePgIdentityRepository} from '../../apps/api/src/modules/identity/infrastructure/pgIdentity.ts';

const id='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const project='https://evolve-test.supabase.co';
const verified={id,email:'creator@example.test',email_confirmed_at:'2026-01-01T00:00:00Z'};
const db=new PGlite();
after(()=>db.close());

test('verification uses only configured Supabase endpoint and an opaque bearer, not claimed identity',async()=>{
 let calls=0;
 const verify=makeSupabaseVerifier(project,'sb_publishable_test',async(url,options)=>{
  calls++;
  assert.equal(url,project+'/auth/v1/user');
  assert.equal(options.headers.Authorization,'Bearer genuine.jwt.token');
  assert.equal(options.redirect,'error');
  return Response.json(verified);
 });
 assert.equal(await verify(new Request('https://app.example',{headers:{'x-account-id':other}})),null);
 const request=new Request('https://app.example',{headers:{Authorization:'Bearer genuine.jwt.token','x-account-id':other}});
 assert.deepEqual(await verify(request),{issuer:project+'/auth/v1',subject:id});
 assert.equal(calls,1);
});

test('invalid tokens and unconfirmed/anonymous accounts are rejected; provider outage is not a login',async()=>{
 const request=new Request('https://app.example',{headers:{Authorization:'Bearer some.jwt.token'}});
 const withResponse=(make)=>makeSupabaseVerifier(project,'sb_publishable_test',async()=>make());
 assert.equal(await withResponse(()=>new Response(null,{status:401}))(request),null);
 assert.equal(await withResponse(()=>Response.json({id,email:'a@x.test'}))(request),null);
 assert.equal(await withResponse(()=>Response.json({...verified,is_anonymous:true}))(request),null);
 await assert.rejects(()=>withResponse(()=>new Response(null,{status:503}))(request));
});

test('verified identity resolves to one stable account; a different subject stays isolated',async()=>{
 for(const file of ['0001_identity_forge.sql','0002_supabase_runtime.sql']){
  await db.exec(await readFile(new URL('../../packages/database/migrations/'+file,import.meta.url),'utf8'));
 }
 const runtime={transaction:fn=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE evolve_runtime');return fn(tx);})};
 const repo=makePgIdentityRepository(runtime);
 const req=new Request('https://app.example');
 const subject=(sub,issuer=project+'/auth/v1')=>makeIdentityResolver(async()=>({issuer,subject:sub}),repo);
 const [one,two]=await Promise.all([subject(id)(req),subject(id)(req)]);
 assert.ok(one?.accountId);
 assert.deepEqual(one,two);
 assert.notEqual((await subject(other)(req)).accountId,one.accountId);
 assert.notEqual((await subject(id,'https://different.example/auth/v1')(req)).accountId,one.accountId);
 await db.query("UPDATE identity.accounts SET state='suspended' WHERE id=$1",[one.accountId]);
 assert.equal(await subject(id)(req),null);
 assert.equal(await makeIdentityResolver(async()=>null,repo)(req),null);
 const tables=await db.query("SELECT count(*)::int AS total FROM identity.accounts");
 assert.equal(tables.rows[0].total,3);
 await assert.rejects(runtime.transaction(tx=>tx.query("UPDATE identity.accounts SET state='active'")));
});

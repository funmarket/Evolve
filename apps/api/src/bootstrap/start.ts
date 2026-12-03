import { openDatabase } from '../database/postgres.ts';
import { makeDraftService } from '../modules/forge/application/privateDrafts.ts';
import { makeDraftHandler } from '../modules/forge/http/drafts.ts';
import { makePgDraftRepository } from '../modules/forge/infrastructure/pgDrafts.ts';
import { makeIdentityResolver } from '../modules/identity/application/resolveActor.ts';
import { makePgIdentityRepository } from '../modules/identity/infrastructure/pgIdentity.ts';
import { makeSupabaseVerifier } from '../modules/identity/infrastructure/supabaseVerifier.ts';
import { makeHttpServer } from './httpServer.ts';

function required(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing required environment: '+name);
  return value;
}

async function start() {
  const origin = new URL(required('EVOLVE_WEB_ORIGIN'));
  if (!['https:', 'http:'].includes(origin.protocol) || origin.href !== origin.origin+'/') throw new Error('Expected a web origin, not a URL path');
  const verifier = makeSupabaseVerifier(required('SUPABASE_URL'), required('SUPABASE_PUBLISHABLE_KEY'));
  const port = Number(process.env.PORT ?? '8787');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  const database = openDatabase(required('EVOLVE_DATABASE_URL'));
  try {
    await database.verifyRuntimeRole();
    const resolveActor = makeIdentityResolver(verifier, makePgIdentityRepository(database.db));
    const draftService = makeDraftService(makePgDraftRepository(database.db));
    const server = makeHttpServer(origin.origin, makeDraftHandler(draftService, resolveActor));
    server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log('EVOLVE private API listening on port '+port));
    server.once('error', () => {
      console.error('EVOLVE could not start its HTTP server');
      void database.close().finally(() => { process.exitCode = 1; });
    });
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      process.once(signal, () => server.close(() => { void database.close(); }));
    }
  } catch (error) {
    await database.close();
    throw error;
  }
}

void start().catch(() => {
  // Do not print provider/network exceptions: they can contain sensitive connection data.
  console.error('EVOLVE API did not start. Check required configuration, the database connection, runtime role and migrations.');
  process.exitCode = 1;
});

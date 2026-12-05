import pg from 'pg';
import type { TransactionalDatabase } from './transaction.ts';
const { Pool } = pg;

export function openDatabase(connectionString: string) {
  // A trusted dedicated login is supplied by the API environment, never browser config.
  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 8000 });
  pool.on('error', () => { console.error('Idle database connection failed'); });

  const db: TransactionalDatabase = {
    async transaction(operation) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SET LOCAL ROLE evolve_runtime');
        const output = await operation({
          async query<R>(sql: string, values?: unknown[]) {
            const result = await client.query(sql, values);
            return { rows: result.rows as R[] };
          },
        });
        await client.query('COMMIT');
        return output;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch { client.release(true); throw error; }
        throw error;
      } finally {
        // A failed rollback must not leave a reusable connection in the pool.
        try { client.release(); } catch { /* already destroyed above */ }
      }
    },
  };

  return {
    db,
    async verifyRuntimeRole() {
      const { rows } = await pool.query<{
        allowed: boolean;
      }>(`SELECT (
        r.rolname NOT IN ('postgres','service_role','supabase_admin') AND
        NOT r.rolsuper AND NOT r.rolbypassrls AND NOT r.rolcreaterole AND
        pg_has_role(r.oid, 'evolve_runtime', 'MEMBER') AND
        NOT EXISTS (
          SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname IN ('identity','forge') AND pg_has_role(r.oid,c.relowner,'MEMBER')
        )
      ) AS allowed FROM pg_roles r WHERE r.rolname=session_user`);
      if (!rows[0]?.allowed) throw new Error('Use a dedicated restricted EVOLVE API login');
      await db.transaction(async tx => {
        await tx.query('SELECT id FROM forge.projects LIMIT 0');
        await tx.query('SELECT id FROM identity.accounts LIMIT 0');
        await tx.query('SELECT revision FROM forge.project_versions LIMIT 0');
      });
    },
    verifyOriginRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT certificate_id FROM origin_lock.receipts LIMIT 0');
      await tx.query('SELECT id,allow_funding FROM origin_lock.shares LIMIT 0');
    }),
    verifyPassportRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT account_id FROM passport.profiles LIMIT 0');
      await tx.query('SELECT id FROM passport.credits LIMIT 0');
      await tx.query('SELECT id FROM passport.hiring_inquiries LIMIT 0');
      await tx.query('SELECT id FROM gateway.funding_inquiries LIMIT 0');
    }),
    verifyPassportDetailsRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT account_id FROM passport.professional_details LIMIT 0');
    }),
    verifyWorldsRuntime: () => db.transaction(async tx => {
      const {rows}=await tx.query<{allowed:boolean}>(`SELECT
        has_function_privilege(current_user,'worlds.read(text,uuid,timestamptz,uuid)','EXECUTE')
        AND has_function_privilege(current_user,'worlds.decide_membership(uuid,uuid,text)','EXECUTE')
        AND NOT has_table_privilege(current_user,'worlds.communities','SELECT')
        AND NOT has_table_privilege(current_user,'worlds.memberships','SELECT') AS allowed`);
      if(!rows[0]?.allowed)throw new Error('Expected the restricted Worlds runtime role');
    }),
    verifyNotificationsRuntime: () => db.transaction(async tx => {
      const {rows}=await tx.query<{allowed:boolean}>(`SELECT
        has_function_privilege(current_user,'notifications.read(text,timestamptz,uuid)','EXECUTE')
        AND has_function_privilege(current_user,'notifications.mark_read(uuid)','EXECUTE')
        AND NOT has_table_privilege(current_user,'notifications.items','SELECT') AS allowed`);
      if(!rows[0]?.allowed)throw new Error('Expected the restricted Notifications runtime role');
    }),
    verifyCastRuntime: () => db.transaction(async tx => {
      const {rows}=await tx.query<{allowed:boolean}>(`SELECT
        has_function_privilege(current_user,'cast_pool.launch(text,uuid)','EXECUTE')
        AND has_function_privilege(current_user,'cast_pool.pick_up(uuid)','EXECUTE')
        AND has_function_privilege(current_user,'cast_pool.floating()','EXECUTE')
        AND has_function_privilege(current_user,'cast_pool.availability()','EXECUTE')
        AND NOT has_table_privilege(current_user,'cast_pool.bottles','SELECT')
        AND NOT has_function_privilege(current_user,'link.open_cast_chat(uuid,uuid,uuid,text,timestamptz)','EXECUTE') AS allowed`);
      if(!rows[0]?.allowed)throw new Error('Expected the restricted Cast runtime role');
    }),
    verifyDriftRuntime: () => db.transaction(async tx => {
      const {rows}=await tx.query<{allowed:boolean}>(`SELECT
        has_function_privilege(current_user,'drift.membership(text,text)','EXECUTE')
        AND has_function_privilege(current_user,'link.room_read(uuid,timestamptz,uuid)','EXECUTE')
        AND has_function_privilege(current_user,'link.room_send(uuid,text,uuid)','EXECUTE')
        AND NOT has_function_privilege(current_user,'link.room_grant_change(uuid,uuid,text,text,interval)','EXECUTE')
        AND NOT has_table_privilege(current_user,'link.room_access','SELECT')
        AND NOT has_table_privilege(current_user,'link.messages','SELECT') AS allowed`);
      if(!rows[0]?.allowed)throw new Error('Expected the restricted Drift runtime role');
    }),
    verifyLinkRuntime: () => db.transaction(async tx => {
      const {rows}=await tx.query<{allowed:boolean}>(`SELECT
        has_function_privilege(current_user,'link.read(text,uuid,timestamptz,uuid)','EXECUTE')
        AND has_function_privilege(current_user,'link.write(text,uuid,boolean,text,uuid)','EXECUTE')
        AND NOT has_table_privilege(current_user,'link.messages','SELECT')
        AND NOT has_table_privilege(current_user,'link.threads','SELECT')
        AND NOT has_table_privilege(current_user,'social.blocks','SELECT') AS allowed`);
      if(!rows[0]?.allowed)throw new Error('Expected the restricted Link runtime role');
    }),
    verifyPulseRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT id FROM pulse.posts LIMIT 0');
      await tx.query('SELECT id FROM pulse.comments LIMIT 0');
      await tx.query('SELECT post_id FROM pulse.reactions LIMIT 0');
      await tx.query('SELECT post_id FROM pulse.bookmarks LIMIT 0');
      await tx.query('SELECT pulse.reaction_count(NULL)');
    }),
    verifyDiscoveryRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT id FROM discovery.teasers LIMIT 0');
      await tx.query('SELECT id FROM discovery.review_teasers(NULL,NULL) LIMIT 0');
    }),
    verifyOrganizationVerificationRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT id FROM organizations.verification_cases LIMIT 0');
      await tx.query('SELECT organizations.is_verification_reviewer()');
      const {rows}=await tx.query<{ready:boolean}>("SELECT to_regprocedure('organizations.decide_verification(uuid,text,text,text,text)') IS NOT NULL AS ready");
      if(!rows[0]?.ready)throw new Error('Expected independent representation review migration');
    }),
    verifyOrganizationsRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT id FROM organizations.companies LIMIT 0');
      await tx.query('SELECT id FROM organizations.representatives LIMIT 0');
    }),
    verifyMediaRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT id FROM media.assets LIMIT 0');
      await tx.query('SELECT avatar_asset_id FROM passport.profiles LIMIT 0');
    }),
    verifyCoverMediaRuntime: () => db.transaction(async tx => {
      await tx.query('SELECT cover_asset_id FROM passport.profiles LIMIT 0');
      const {rows}=await tx.query<{ok:boolean}>("SELECT has_function_privilege(current_user,'media.claim_image_cleanup(text)','EXECUTE') AS ok");
      if(!rows[0]?.ok)throw new Error('Cover media cleanup is not configured');
    }),
    close: () => pool.end(),
  };
}

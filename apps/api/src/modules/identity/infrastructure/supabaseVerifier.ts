import type { VerifySubject } from '../application/resolveActor.ts';

export function makeSupabaseVerifier(
  projectUrl: string,
  publishableKey: string,
  fetchUser: typeof fetch = fetch,
): VerifySubject {
  const parsed = new URL(projectUrl);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('Supabase project URL must be an HTTPS origin');
  }
  const issuer = parsed.origin + '/auth/v1';
  if (!publishableKey.startsWith('sb_publishable_')) throw new Error('Supabase publishable key required');

  return async (request) => {
    const authorization = request.headers.get('authorization');
    if (!authorization || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization) || authorization.length > 8192) return null;

    // Supabase Auth validates the supplied token on the configured project.
    // Never decode a client token and assume its claims are authoritative.
    const response = await fetchUser(issuer + '/user', {
      headers: { Authorization: authorization, apikey: publishableKey },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    });
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw new Error('Identity verification unavailable');
    const user: unknown = await response.json();
    if (!user || typeof user !== 'object') return null;
    const row = user as Record<string, unknown>;
    if (typeof row.id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(row.id)
      || typeof row.email !== 'string' || typeof row.email_confirmed_at !== 'string' || row.is_anonymous === true) return null;
    return { issuer, subject: row.id };
  };
}

import { createClient } from '@supabase/supabase-js';

function validOrigin(raw: string | undefined, allowLoopback: boolean): string | null {
  if (!raw || raw.includes('YOUR_PROJECT')) return null;
  try {
    const url = new URL(raw);
    const loopback = allowLoopback && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    return (url.protocol === 'https:' || loopback) && url.href === url.origin + '/' ? url.origin : null;
  } catch { return null; }
}

const project = validOrigin(import.meta.env.VITE_SUPABASE_URL, false);
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
export const apiOrigin = validOrigin(import.meta.env.VITE_EVOLVE_API_ORIGIN, true);
export const supabase = project && key?.startsWith('sb_publishable_') && !key.includes('REPLACE') && apiOrigin
  ? createClient(project, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })
  : null;

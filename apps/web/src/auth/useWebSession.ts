import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase.ts';

export type WebSession =
  | { state: 'off' | 'loading' | 'guest' }
  | { state: 'signedIn'; session: Session };

export function useWebSession() {
  const [current, setCurrent] = useState<WebSession>({ state: supabase ? 'loading' : 'off' });
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let mounted = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (mounted) setCurrent(session ? { state: 'signedIn', session } : { state: 'guest' });
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);
  return current;
}

import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import type { Locale } from '../../localization/locales.ts';
import type { WebSession } from '../../auth/useWebSession.ts';
import { supabase } from '../../auth/supabase.ts';
import { rememberDraftReturn, safeDraftReturn, takeDraftReturn } from '../../auth/returnPath.ts';
import { draftCopy } from './draftCopy.ts';

export function DraftSignIn({ locale, webSession }: { locale: Locale; webSession: WebSession }) {
  const c = draftCopy(locale);
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle'|'sending'|'sent'|'error'>('idle');

  useEffect(() => {
    if (webSession.state !== 'signedIn') return;
    const saved = takeDraftReturn();
    navigate(location.state?.next ? safeDraftReturn(location.state.next) : saved, { replace: true });
  }, [webSession.state, navigate, location.state]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    if (!client || state === 'sending') return;
    rememberDraftReturn(location.state?.next);
    setState('sending');
    try {
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin+'/signin' },
      });
      setState(error ? 'error' : 'sent');
    } catch { setState('error'); }
  }

  return <section className="destination draft-screen">
    <div className="destination-heading"><h1>{c.signIn}</h1></div>
    {!supabase ? <p>{c.unavailable}</p> : webSession.state !== 'guest' ? <p role="status">{c.loading}</p> :
      <form className="draft-form" onSubmit={send}>
        <label htmlFor="signin-email">{c.email}</label>
        <input id="signin-email" name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254}
          value={email} onChange={e=>{setEmail(e.target.value);if(state==='sent'||state==='error')setState('idle');}} disabled={state==='sending'}/>
        <button className="ui-pill" data-tone="blue" type="submit" disabled={state==='sending'||state==='sent'}>
          <Mail size={18} aria-hidden/>{state==='sending'?c.sending:c.send}
        </button>
        {state==='sent' && <p role="status">{c.sent}</p>}
        {(state==='error' || (state==='idle' && new URLSearchParams(location.search).has('error'))) && <p role="alert">{c.fail}</p>}
      </form>}
  </section>;
}

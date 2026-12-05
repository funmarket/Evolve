const key = 'evolve.auth.return';

export function safeDraftReturn(path: unknown): string {
  return typeof path === 'string' && (path==='/'||/^\/worlds(?:\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})?$/i.test(path)||path==='/notifications'||path==='/drift'||path==='/cast'||/^\/messages(?:\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})?$/i.test(path)||/^\/posts\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(path)||path==='/profile'||path==='/organizations'||path==='/explore'||/^\/drafts(?:\/(?:new|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}))?$/i.test(path))
    ? path : '/drafts';
}

export function rememberDraftReturn(path: unknown) {
  try { localStorage.setItem(key, safeDraftReturn(path)); } catch { /* falls back to the draft list */ }
}

export function takeDraftReturn() {
  try {
    const value = localStorage.getItem(key);
    localStorage.removeItem(key);
    return safeDraftReturn(value);
  } catch { return '/drafts'; }
}

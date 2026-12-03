import { Navigate, useLocation, useParams } from 'react-router-dom';
import type { WebSession } from '../../auth/useWebSession.ts';
import type { Locale } from '../../localization/locales.ts';
import { DraftEditor } from './DraftEditor.tsx';
import { DraftList } from './DraftList.tsx';
import { draftCopy } from './draftCopy.ts';

export function DraftRoute({ locale, webSession, view }: { locale: Locale; webSession: WebSession; view: 'list'|'new'|'edit' }) {
  const current = useLocation();
  const { id } = useParams();
  const c = draftCopy(locale);
  if (webSession.state === 'off') return <p role="status">{c.unavailable}</p>;
  if (webSession.state === 'loading') return <p role="status">{c.loading}</p>;
  if (webSession.state !== 'signedIn') return <Navigate to="/signin" state={{ next: current.pathname }} replace/>;
  const userId = webSession.session.user.id;
  if (view==='list') return <DraftList key={userId} userId={userId} locale={locale}/>;
  return <DraftEditor key={userId+':'+(id??'new')} userId={userId} id={view==='edit'?id:undefined} locale={locale}/>;
}

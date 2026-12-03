import { Bell } from 'lucide-react';
import type { Label } from '../../localization/messages.ts';

export function NotificationsPage({t}:{t:(key:Label)=>string}) {
 return <section className="destination">
  <div className="destination-heading"><h1>{t('notifications')}</h1><p>{t('notificationsIntro')}</p></div>
  <div className="destination-empty" data-tone="coral">
   <span className="tile-icon"><Bell size={23} aria-hidden/></span>
   <h2>{t('notificationsEmptyTitle')}</h2>
   <p>{t('notificationsEmptyBody')}</p>
  </div>
 </section>;
}

import {DriftPage} from '../features/drift/DriftPage.tsx';
import {driftEnabled} from '../features/drift/api.ts';
import {AccountDrawerIdentity} from './AccountDrawerIdentity.tsx';
import {AccountAvatar} from './AccountAvatar.tsx';
import {useAccountAvatar} from '../features/passport/useAccountAvatar.ts';
import {BrandLink} from './brand/BrandLink.tsx';
import {DiscoveryPage,permissionedDiscoveryAvailable} from '../features/discovery/DiscoveryPage.tsx';
import {useState,useRef,useEffect} from 'react';
import {NavLink,Link,Route,Routes,useLocation} from 'react-router-dom';
import {Compass,House,Plus,BottleWine,MessageCircle,UserRound,Settings2,ArrowUpRight,Bell,BriefcaseBusiness,Building2} from 'lucide-react';
import { usePreferences } from '../preferences/usePreferences.ts';
import {direction} from '../preferences/model.ts';
import {messages,type Label} from '../localization/messages.ts';
import {Overlay} from './Overlay.tsx';
import {Home} from '../pages/Home.tsx';
import {WorldsPage} from '../features/worlds/WorldsPage.tsx';
import {LinkPage} from '../features/link/LinkPage.tsx';
import {PulsePostRoute} from '../features/pulse/Pulse.tsx';
import {CastPage} from '../features/cast/CastPage.tsx';
import {socialCopy} from '../localization/socialCopy.ts';
import {Settings} from '../pages/Settings.tsx';
import {OrganizationsPage,organizationsAvailable} from '../features/organizations/OrganizationsPage.tsx';
import {organizationCopy} from '../features/organizations/copy.ts';
import {PassportPage} from '../features/passport/PassportPage.tsx';
import {GigsPage} from '../features/gigs/GigsPage.tsx';
import {notificationCopy} from '../features/notifications/copy.ts';
import {useUnreadNotifications} from '../features/notifications/useUnreadNotifications.ts';
import {NotificationsPage} from '../features/notifications/NotificationsPage.tsx';
import {useScrollNavigation} from './useScrollNavigation.ts';
import {primaryNavigation,notificationPath} from './navigation.ts';
import {useWebSession} from '../auth/useWebSession.ts';
import {supabase} from '../auth/supabase.ts';
import {DraftRoute} from '../features/drafts/DraftRoutes.tsx';
import {DraftSignIn} from '../features/drafts/DraftSignIn.tsx';
import {draftCopy} from '../features/drafts/draftCopy.ts';
import '../features/drafts/draftStyles.css';

const navIcons={home:House,cast:BottleWine,explore:Compass,gigs:BriefcaseBusiness,inbox:MessageCircle};


export function Shell() {
 const {preferences,setPreferences}=usePreferences();
 const webSession=useWebSession();
 const signedIn=webSession.state==='signedIn';
 const avatar=useAccountAvatar(signedIn?webSession.session.user.id:null);
 const authCopy=draftCopy(preferences.locale);
 const [panel,setPanel]=useState<'drawer'|null>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const loc=useLocation();
 const [notifyRevision,setNotifyRevision]=useState(0);
 const unread=useUnreadNotifications(webSession,notifyRevision,loc.pathname);
 const unreadLabel=notificationCopy(preferences.locale).unread;
 const navHidden=useScrollNavigation(loc.pathname);
 const driftFullScreen=driftEnabled&&signedIn&&loc.pathname==='/drift';
 const t=(key:Label)=>messages[preferences.locale][key];
 const dir=direction(preferences.locale);
 const open=(button:HTMLButtonElement)=>{trigger.current=button;setPanel('drawer');};
 const close=()=>setPanel(null);
 useEffect(()=>{if(!panel&&trigger.current){trigger.current.focus();trigger.current=null;}},[panel]);
 useEffect(()=>{window.scrollTo(0,0);},[loc.pathname]);
 const empty=(title:Label,body:Label)=><section className="empty-page"><p className="eyebrow">{t('preview')}</p><h1>{t(title)}</h1><p>{t(body)}</p></section>;
 return <>
 {!driftFullScreen&&<header className="topbar" dir={dir.shell}><div className="header-inner">
  <button className="avatar" aria-label={t('account')} aria-haspopup="dialog" aria-expanded={panel==='drawer'} onClick={e=>open(e.currentTarget)}><AccountAvatar src={avatar.src}/></button>
  <BrandLink/>
  <NavLink className="header-alert" data-tone="coral" to={notificationPath} aria-label={unread?`${t('notifications')} · ${unreadLabel}: ${unread.toLocaleString(preferences.locale)}`:t('notifications')}><Bell size={21} aria-hidden/>{unread>0&&<span className="header-alert-count" aria-hidden>{unread>99?'99+':unread.toLocaleString(preferences.locale)}</span>}</NavLink>
 </div></header>}
 <main className="content" dir={dir.content}>
  <Routes>
   <Route path="/" element={<Home t={t} locale={preferences.locale} draftsAvailable={Boolean(supabase)} companiesAvailable={organizationsAvailable&&Boolean(supabase)} session={webSession}/>}/><Route path="/telegram" element={<Home t={t} locale={preferences.locale} draftsAvailable={Boolean(supabase)} companiesAvailable={organizationsAvailable&&Boolean(supabase)} session={webSession}/>}/>
   <Route path="/posts/:id" element={<PulsePostRoute locale={preferences.locale} session={webSession}/>}/>
   <Route path="/worlds" element={<WorldsPage locale={preferences.locale} session={webSession}/>}/>
   <Route path="/worlds/:id" element={<WorldsPage locale={preferences.locale} session={webSession}/>}/>
   <Route path="/drift" element={<DriftPage webSession={webSession} locale={preferences.locale}/>}/>
   <Route path="/cast" element={<CastPage locale={preferences.locale} webSession={webSession}/>}/>
   <Route path="/explore" element={permissionedDiscoveryAvailable?<DiscoveryPage session={webSession} locale={preferences.locale}/>:empty('explore','subtitle')}/><Route path="/messages" element={<LinkPage locale={preferences.locale} session={webSession}/>}/>
   <Route path="/messages/:id" element={<LinkPage locale={preferences.locale} session={webSession}/>}/>
   <Route path="/gigs" element={<GigsPage t={t}/>}/><Route path={notificationPath} element={<NotificationsPage t={t} locale={preferences.locale} session={webSession} onRead={()=>setNotifyRevision(v=>v+1)}/>}/>
   {organizationsAvailable&&<Route path="/organizations" element={<OrganizationsPage session={webSession} locale={preferences.locale}/>}/>}
   <Route path="/profile" element={<PassportPage session={webSession} locale={preferences.locale} onAvatarChange={avatar.refresh}/>}/>
   <Route path="/signin" element={<DraftSignIn locale={preferences.locale} webSession={webSession}/>}/>
   <Route path="/drafts" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="list"/>}/>
   <Route path="/drafts/new" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="new"/>}/>
   <Route path="/drafts/:id" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="edit"/>}/>
   <Route path="/settings" element={<Settings t={t} preferences={preferences} update={setPreferences}/>}/>
   <Route path="*" element={<section className="empty-page"><h1>{t('notFound')}</h1><Link to="/">{t('back')}</Link></section>}/>
  </Routes>
 </main>
 {!driftFullScreen&&<nav className="nav" data-scroll-hidden={navHidden} dir={dir.shell} aria-label="EVOLVE"><div className="nav-inner">
  {primaryNavigation.map(item=>{
   const Icon=navIcons[item.id];
   const telegramHome=item.id==='home'&&loc.pathname==='/telegram';
   return <NavLink key={item.id} data-tone={item.tone} to={item.path} end={item.id==='home'} aria-current={telegramHome?'page':undefined} className={telegramHome?'host-active':undefined}><Icon size={20} aria-hidden/>{item.id==='cast'?socialCopy(preferences.locale).cast:t(item.id)}</NavLink>;
  })}
 </div></nav>}
 {panel==='drawer'&&<Overlay kind="drawer" title={t('account')} closeLabel={t('close')} onClose={close}>
   <AccountDrawerIdentity user={signedIn?webSession.session.user.id:null} src={avatar.src}
     account={t('account')} profile={t('profile')} guest={t('guest')}/>
   <Link className="drawer-row" data-tone="teal" to="/profile" onClick={close}><UserRound size={21} aria-hidden/>{t('profile')}<ArrowUpRight size={15} aria-hidden/></Link>
   {supabase&&<Link className="drawer-row" data-tone="violet" to={signedIn?'/drafts/new':'/signin'} state={signedIn?undefined:{next:'/drafts/new'}} onClick={close}><Plus size={21} aria-hidden/>{t('create')}<ArrowUpRight size={15} aria-hidden/></Link>}
   {supabase && (signedIn
    ? <Link className="drawer-row" data-tone="blue" to="/drafts" onClick={close}><BriefcaseBusiness size={21} aria-hidden/>{authCopy.drafts}<ArrowUpRight size={15} aria-hidden/></Link>
    : <Link className="drawer-row" data-tone="blue" to="/signin" onClick={close}><UserRound size={21} aria-hidden/>{authCopy.signIn}<ArrowUpRight size={15} aria-hidden/></Link>)}
   {organizationsAvailable&&signedIn&&<Link className="drawer-row" data-tone="teal" to="/organizations" onClick={close}><Building2 size={21} aria-hidden/>{organizationCopy(preferences.locale).title}<ArrowUpRight size={15} aria-hidden/></Link>}
   <Link className="drawer-row" data-tone="violet" to="/settings" onClick={close}><Settings2 size={21} aria-hidden/>{t('settings')}<ArrowUpRight size={15} aria-hidden/></Link>
   {signedIn && <Link className="drawer-row" to="/" onClick={()=>{close();void supabase?.auth.signOut({scope:'local'});}}><ArrowUpRight size={21} aria-hidden/>{authCopy.signOut}</Link>}
 </Overlay>}

 </>;
}

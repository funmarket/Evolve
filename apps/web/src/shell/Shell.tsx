import {DiscoveryPage,permissionedDiscoveryAvailable} from '../features/discovery/DiscoveryPage.tsx';
import {useState,useRef,useEffect} from 'react';
import {NavLink,Link,Route,Routes,useLocation} from 'react-router-dom';
import {Compass,House,Plus,MessageCircle,UserRound,Settings2,ArrowUpRight,Bell,BriefcaseBusiness,Building2} from 'lucide-react';
import { usePreferences } from '../preferences/usePreferences.ts';
import {direction} from '../preferences/model.ts';
import {messages,type Label} from '../localization/messages.ts';
import {Overlay} from './Overlay.tsx';
import {Home} from '../pages/Home.tsx';
import {Settings} from '../pages/Settings.tsx';
import {OrganizationsPage,organizationsAvailable} from '../features/organizations/OrganizationsPage.tsx';
import {organizationCopy} from '../features/organizations/copy.ts';
import {PassportPage} from '../features/passport/PassportPage.tsx';
import {GigsPage} from '../features/gigs/GigsPage.tsx';
import {NotificationsPage} from '../features/notifications/NotificationsPage.tsx';
import {useScrollNavigation} from './useScrollNavigation.ts';
import {primaryNavigation,notificationPath} from './navigation.ts';
import {useWebSession} from '../auth/useWebSession.ts';
import {supabase} from '../auth/supabase.ts';
import {DraftRoute} from '../features/drafts/DraftRoutes.tsx';
import {DraftSignIn} from '../features/drafts/DraftSignIn.tsx';
import {draftCopy} from '../features/drafts/draftCopy.ts';
import '../features/drafts/draftStyles.css';

const navIcons={home:House,explore:Compass,gigs:BriefcaseBusiness,inbox:MessageCircle};


export function Shell() {
 const {preferences,setPreferences}=usePreferences();
 const webSession=useWebSession();
 const signedIn=webSession.state==='signedIn';
 const authCopy=draftCopy(preferences.locale);
 const [panel,setPanel]=useState<'drawer'|'sheet'|null>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const loc=useLocation();
 const navHidden=useScrollNavigation(loc.pathname);
 const t=(key:Label)=>messages[preferences.locale][key];
 const dir=direction(preferences.locale);
 const open=(kind:'drawer'|'sheet',button:HTMLButtonElement)=>{trigger.current=button;setPanel(kind);};
 const close=()=>setPanel(null);
 useEffect(()=>{if(!panel&&trigger.current){trigger.current.focus();trigger.current=null;}},[panel]);
 useEffect(()=>{window.scrollTo(0,0);},[loc.pathname]);
 const empty=(title:Label,body:Label)=><section className="empty-page"><p className="eyebrow">{t('preview')}</p><h1>{t(title)}</h1><p>{t(body)}</p></section>;
 return <>
 <header className="topbar" dir={dir.shell}><div className="header-inner">
  <button className="avatar" aria-label={t('account')} aria-haspopup="dialog" aria-expanded={panel==='drawer'} onClick={e=>open('drawer',e.currentTarget)}><UserRound size={19} aria-hidden/></button>
  <Link className="wordmark" to="/" aria-label="EVOLVE"><i aria-hidden/>EVOLVE</Link>
  <NavLink className="header-alert" data-tone="coral" to={notificationPath} aria-label={t('notifications')}><Bell size={21} aria-hidden/></NavLink>
 </div></header>
 <main className="content" dir={dir.content}>
  <Routes>
   <Route path="/" element={<Home t={t} locale={preferences.locale} draftsAvailable={Boolean(supabase)}/>}/><Route path="/telegram" element={<Home t={t} locale={preferences.locale} draftsAvailable={Boolean(supabase)}/>}/>
   <Route path="/explore" element={permissionedDiscoveryAvailable?<DiscoveryPage session={webSession} locale={preferences.locale}/>:empty('explore','subtitle')}/><Route path="/messages" element={empty('inbox','emptyInbox')}/>
   <Route path="/gigs" element={<GigsPage t={t}/>}/><Route path={notificationPath} element={<NotificationsPage t={t}/>}/>
   {organizationsAvailable&&<Route path="/organizations" element={<OrganizationsPage session={webSession} locale={preferences.locale}/>}/>}
   <Route path="/profile" element={<PassportPage session={webSession} locale={preferences.locale}/>}/>
   <Route path="/signin" element={<DraftSignIn locale={preferences.locale} webSession={webSession}/>}/>
   <Route path="/drafts" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="list"/>}/>
   <Route path="/drafts/new" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="new"/>}/>
   <Route path="/drafts/:id" element={<DraftRoute locale={preferences.locale} webSession={webSession} view="edit"/>}/>
   <Route path="/settings" element={<Settings t={t} preferences={preferences} update={setPreferences}/>}/>
   <Route path="*" element={<section className="empty-page"><h1>{t('notFound')}</h1><Link to="/">{t('back')}</Link></section>}/>
  </Routes>
 </main>
 <nav className="nav" data-scroll-hidden={navHidden} dir={dir.shell} aria-label="EVOLVE"><div className="nav-inner">
  {primaryNavigation.map(item=>{
   if(item.id==='create')return <button key={item.id} data-tone={item.tone} type="button" aria-haspopup="dialog" aria-expanded={panel==='sheet'} onClick={e=>open('sheet',e.currentTarget)}><span className="create-icon"><Plus size={20} aria-hidden/></span>{t(item.id)}</button>;
   const Icon=navIcons[item.id];
   const telegramHome=item.id==='home'&&loc.pathname==='/telegram';
   return <NavLink key={item.id} data-tone={item.tone} to={item.path} end={item.id==='home'} aria-current={telegramHome?'page':undefined} className={telegramHome?'host-active':undefined}><Icon size={20} aria-hidden/>{t(item.id)}</NavLink>;
  })}
 </div></nav>
 {panel==='drawer'&&<Overlay kind="drawer" title={t('account')} closeLabel={t('close')} onClose={close}>
   <div className="drawer-identity"><span className="avatar"><UserRound size={19} aria-hidden/></span><div><strong>EVOLVE</strong><p>{t('guest')}</p></div></div>
   <Link className="drawer-row" data-tone="teal" to="/profile" onClick={close}><UserRound size={21} aria-hidden/>{t('profile')}<ArrowUpRight size={15} aria-hidden/></Link>
   {supabase && (signedIn
    ? <Link className="drawer-row" data-tone="blue" to="/drafts" onClick={close}><BriefcaseBusiness size={21} aria-hidden/>{authCopy.drafts}<ArrowUpRight size={15} aria-hidden/></Link>
    : <Link className="drawer-row" data-tone="blue" to="/signin" onClick={close}><UserRound size={21} aria-hidden/>{authCopy.signIn}<ArrowUpRight size={15} aria-hidden/></Link>)}
   {organizationsAvailable&&signedIn&&<Link className="drawer-row" data-tone="teal" to="/organizations" onClick={close}><Building2 size={21} aria-hidden/>{organizationCopy(preferences.locale).title}<ArrowUpRight size={15} aria-hidden/></Link>}
   <Link className="drawer-row" data-tone="violet" to="/settings" onClick={close}><Settings2 size={21} aria-hidden/>{t('settings')}<ArrowUpRight size={15} aria-hidden/></Link>
   {signedIn && <Link className="drawer-row" to="/" onClick={()=>{close();void supabase?.auth.signOut({scope:'local'});}}><ArrowUpRight size={21} aria-hidden/>{authCopy.signOut}</Link>}
 </Overlay>}
 {panel==='sheet' &&<Overlay kind="sheet" title={t('create')} closeLabel={t('close')} onClose={close}><p dir={dir.content} className="sheet-note">{supabase ? authCopy.privateNote : t('emptyCreate')}</p>
  {supabase && <Link className="ui-pill" data-tone="violet" to={signedIn?'/drafts/new':'/signin'}
    state={signedIn?undefined:{next:'/drafts/new'}} onClick={close}><Plus size={18} aria-hidden/>{signedIn?authCopy.newDraft:authCopy.signIn}</Link>}</Overlay>}
 </>;
}

import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { io } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { Activity, Anchor, Bell, Boxes, ChevronLeft, ChevronRight, ClipboardCheck, Container, FileBarChart, FileClock, Landmark, Languages, LogOut, Menu, Moon, Search, Settings, ShieldCheck, Ship, Sun, Tractor, Truck, UsersRound, Warehouse, Wrench } from 'lucide-react';
import { api } from '../api/client.ts';
import { useAuthStore, useUiStore } from '../stores/auth.ts';
import { Button } from '../components/ui.tsx';

const navigation = [
  ['controlCenter', '/', Activity, 'dashboard.read'], ['containers', '/containers', Container, 'container.read'], ['yard', '/yard', Warehouse, 'yard.read'],
  ['vessels', '/vessels', Ship, 'vessel.read'], ['berths', '/berths', Anchor, 'berth.read'], ['gate', '/gate', Truck, 'gate.read'],
  ['customs', '/customs', ShieldCheck, 'customs.inspect'], ['equipment', '/equipment', Tractor, 'equipment.read'], ['maintenance', '/maintenance', Wrench, 'maintenance.read'],
  ['workOrders', '/work-orders', ClipboardCheck, 'workorder.read'], ['finance', '/finance', Landmark, 'invoice.read'], ['reports', '/reports', FileBarChart, 'report.read'],
  ['audit', '/audit', FileClock, 'audit.read'], ['users', '/users', UsersRound, 'user.manage'], ['settings', '/settings', Settings, 'settings.manage'],
] as const;

export function AppLayout() {
  const { t, i18n } = useTranslation(); const location = useLocation(); const navigate = useNavigate();
  const queryClient = useQueryClient();
  const auth = useAuthStore(); const ui = useUiStore(); const [connected, setConnected] = useState(false); const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (!auth.accessToken) return;
    const socket = io(import.meta.env.VITE_SOCKET_URL ?? '/', { auth: { token: auth.accessToken } });
    socket.on('connect', () => setConnected(true)); socket.on('disconnect', () => setConnected(false));
    socket.onAny(() => { void queryClient.invalidateQueries(); });
    return () => { socket.disconnect(); };
  }, [auth.accessToken, queryClient]);
  const current = useMemo(() => navigation.find((item) => location.pathname === item[1])?.[0] ?? 'controlCenter', [location.pathname]);
  const logout = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => undefined); auth.clear(); navigate('/login'); };
  const items = navigation.filter((item) => auth.user?.permissions.includes(item[3]));
  return <div className={`app-shell ${ui.sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className={`sidebar ${mobileOpen ? 'sidebar-mobile-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Boxes size={24}/></div>{!ui.sidebarCollapsed && <div><strong>PORTEX</strong><span>{t('appSubtitle')}</span></div>}</div>
      <nav aria-label="Primary navigation">{items.map(([key, path, Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setMobileOpen(false)}><Icon size={19}/>{!ui.sidebarCollapsed && <span>{t(key)}</span>}</NavLink>)}</nav>
      <button className="collapse-control" onClick={ui.toggleSidebar} aria-label="Toggle sidebar">{ui.sidebarCollapsed ? <ChevronRight size={18}/> : <><ChevronLeft size={18}/><span>Collapse</span></>}</button>
      <div className="demo-label">{!ui.sidebarCollapsed && t('demoSystem')}</div>
    </aside>
    <div className="main-column">
      <header className="topbar">
        <button className="icon-button mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}><Menu size={20}/></button>
        <div className="breadcrumb"><span>PORTEX</span><ChevronRight size={14}/><strong>{t(current)}</strong></div>
        <label className="global-search"><Search size={18}/><input aria-label={t('quickSearch')} placeholder={t('quickSearch')} /></label>
        <div className={`connection-pill ${connected ? 'connected' : ''}`}><span/>{connected ? t('realtimeOnline') : t('connectionLost')}</div>
        <button className="icon-button" aria-label={t('notifications')}><Bell size={20}/><i/></button>
        <button className="icon-button" onClick={ui.toggleTheme} aria-label="Toggle theme">{ui.theme === 'light' ? <Moon size={20}/> : <Sun size={20}/>}</button>
        <Button variant="ghost" className="language-button" onClick={() => void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')}><Languages size={17}/>{t('language')}</Button>
        <div className="profile-menu"><Link to="/profile" className="profile-link"><div className="avatar">{auth.user?.displayName.slice(0, 2).toUpperCase()}</div><div><strong>{auth.user?.displayName}</strong><span>{auth.user?.roles.join(', ')}</span></div></Link><button className="icon-button" onClick={() => void logout()} title={t('signOut')}><LogOut size={18}/></button></div>
      </header>
      <main className="page-content"><Outlet /></main>
    </div>
  </div>;
}

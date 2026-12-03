import { pl } from '../i18n/pl';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Dumbbell, Utensils, ChartNoAxesCombined, LogOut, Settings, Shield } from 'lucide-react';
import { useAuth } from '../context/authState';
import { ProfileEditModal } from './ProfileEditModal';

const tabs = [
  { to: '/', label: pl.dashboard, icon: LayoutDashboard },
  { to: '/workouts', label: pl.workouts, icon: Dumbbell },
  { to: '/nutrition', label: pl.nutrition, icon: Utensils },
  { to: '/statistics', label: pl.statistics, icon: ChartNoAxesCombined },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigation = user?.role === 'ADMIN' ? [...tabs, { to: '/admin', label: pl.admin, icon: Shield }] : tabs;
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="brand">SM1GOAL</NavLink>
        <nav className="desktop-tabs" aria-label={pl.nawigacja}>
          {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'nav-tab active' : 'nav-tab'}><Icon size={17} />{label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setProfileOpen(true)} className="icon-button" aria-label={pl.profile}><Settings size={19} /></button>
          <button type="button" onClick={logout} className="icon-button" aria-label={pl.wylogujSie}><LogOut size={19} /></button>
        </div>
      </header>
      <main className="app-main"><Outlet /></main>
      <nav className="mobile-tabs" style={{ gridTemplateColumns: `repeat(${navigation.length}, 1fr)` }} aria-label={pl.nawigacja}>
        {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'nav-tab active' : 'nav-tab'}><Icon size={20} /><span>{label}</span></NavLink>)}
      </nav>
      {user && profileOpen && <ProfileEditModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />}
    </div>
  );
}

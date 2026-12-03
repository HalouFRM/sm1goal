import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, LayoutDashboard, Dumbbell, Utensils, ChartNoAxesCombined, LogOut, Settings, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ProfileEditModal } from './ProfileEditModal';

const tabs = [
  { to: '/', label: 'Обзор', icon: LayoutDashboard },
  { to: '/workouts', label: 'Тренировки', icon: Dumbbell },
  { to: '/nutrition', label: 'Питание', icon: Utensils },
  { to: '/statistics', label: 'Статистика', icon: ChartNoAxesCombined },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigation = user?.role === 'ADMIN' ? [...tabs, { to: '/admin', label: 'Админ', icon: Shield }] : tabs;
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="brand"><Activity size={24} className="text-emerald-500" />Sm1Goal</NavLink>
        <nav className="desktop-tabs" aria-label="Разделы">
          {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'nav-tab active' : 'nav-tab'}><Icon size={17} />{label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setProfileOpen(true)} className="icon-button" aria-label="Настройки профиля"><Settings size={19} /></button>
          <button type="button" onClick={logout} className="icon-button" aria-label="Выйти"><LogOut size={19} /></button>
        </div>
      </header>
      <main className="app-main"><Outlet /></main>
      <nav className="mobile-tabs" style={{ gridTemplateColumns: `repeat(${navigation.length}, 1fr)` }} aria-label="Разделы">
        {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'nav-tab active' : 'nav-tab'}><Icon size={20} /><span>{label}</span></NavLink>)}
      </nav>
      {user && <ProfileEditModal open={profileOpen} onClose={() => setProfileOpen(false)} user={user} />}
    </div>
  );
}

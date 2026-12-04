import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/authState';
import { adminText as t } from '../i18n/pl';

export function AdminLayout() {
  const { user, logout } = useAuth();
  if (user?.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <div className="admin-shell">
    <header className="admin-header"><NavLink to="/admin" className="admin-brand">{t.title}</NavLink><div><NavLink to="/">{t.userView}</NavLink><button type="button" onClick={logout}>{t.logout}</button></div></header>
    <aside className="admin-sidebar"><p>{t.subtitle}</p><nav aria-label={t.panel}>{[
      ['/admin', t.overview], ['/admin/users', t.users], ['/admin/products', t.products], ['/admin/tools', t.tools],
    ].map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => isActive ? 'active' : ''}>{label}</NavLink>)}</nav><small>{user.full_name}<br />{user.email}</small></aside>
    <main className="admin-main"><Outlet /></main>
  </div>;
}

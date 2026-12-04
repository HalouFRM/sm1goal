import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/Toast';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { DashboardPage } from './pages/DashboardPage';

import { AdminLayout } from './components/AdminLayout';
import { AdminPanel } from './pages/AdminPanel';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminPanel view="overview" />} />
                <Route path="users" element={<AdminPanel key="users" view="users" />} />
                <Route path="products" element={<AdminPanel key="products" view="products" />} />
                <Route path="tools" element={<AdminPanel key="tools" view="tools" />} />
              </Route>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/nutrition" element={<DashboardPage key="nutrition" view="nutrition" />} />
                <Route path="/workouts" element={<DashboardPage key="workouts" view="workouts" />} />
                <Route path="/statistics" element={<StatisticsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { initializeSession } from './api/client.ts';
import { useAuthStore, useUiStore } from './stores/auth.ts';
import { LoginPage } from './pages/LoginPage.tsx';
import { AppLayout } from './layouts/AppLayout.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ContainersPage } from './pages/ContainersPage.tsx';
import { YardPage } from './pages/YardPage.tsx';
import { ModulePage } from './pages/ModulePage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UsersPage } from './pages/UsersPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { BerthSchedulePage } from './pages/BerthSchedulePage.tsx';
import { VesselsPage } from './pages/VesselsPage.tsx';
import { LoadingState } from './components/ui.tsx';

export function App() {
  const { user, initialized } = useAuthStore();
  const theme = useUiStore((state) => state.theme);
  useEffect(() => { void initializeSession(); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  if (!initialized) return <main className="full-state"><LoadingState label="Initializing secure session…" /></main>;
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
    <Route element={user ? <AppLayout /> : <Navigate to="/login" replace />}>
      <Route index element={<DashboardPage />} />
      <Route path="containers" element={<ContainersPage />} />
      <Route path="yard" element={<YardPage />} />
      <Route path="vessels" element={<VesselsPage />} />
      <Route path="berths" element={<BerthSchedulePage />} />
      <Route path="gate" element={<ModulePage titleKey="gate" endpoint="/gate/transactions" permission="gate.read" />} />
      <Route path="customs" element={<ModulePage titleKey="customs" endpoint="/customs" permission="customs.inspect" />} />
      <Route path="equipment" element={<ModulePage titleKey="equipment" endpoint="/equipment" permission="equipment.read" />} />
      <Route path="maintenance" element={<ModulePage titleKey="maintenance" endpoint="/maintenance" permission="maintenance.read" />} />
      <Route path="work-orders" element={<ModulePage titleKey="workOrders" endpoint="/work-orders" permission="workorder.read" />} />
      <Route path="finance" element={<ModulePage titleKey="finance" endpoint="/invoices" permission="invoice.read" paginated />} />
      <Route path="audit" element={<ModulePage titleKey="audit" endpoint="/audit" permission="audit.read" />} />
      <Route path="users" element={<UsersPage />} />
      <Route path="reports" element={<ModulePage titleKey="reports" endpoint="/dashboard" permission="report.read" />} />
      <Route path="settings" element={<ModulePage titleKey="settings" endpoint="/roles" permission="settings.manage" />} />
      <Route path="health" element={<ModulePage titleKey="health" endpoint="/dashboard" permission="settings.manage" />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>;
}

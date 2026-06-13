import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import { NotificationProvider } from '@/components/ui/NotificationProvider';
import { LoginPage } from '@/pages/auth/LoginPage';
import { DriverDashboard } from '@/pages/dashboard/DriverDashboard';
import { JourneyManagerDashboard } from '@/pages/dashboard/JourneyManagerDashboard';
import { AdminDashboard } from '@/pages/dashboard/AdminDashboard';
import { SystemAdminDashboard } from '@/pages/dashboard/SystemAdminDashboard';
import { CreateJourneyPage } from '@/pages/journeys/CreateJourneyPage';
import { JourneyDetailPage } from '@/pages/journeys/JourneyDetailPage';
import { JourneyListPage } from '@/pages/journeys/JourneyListPage';
import { VehicleListPage } from '@/pages/vehicles/VehicleListPage';
import { VehicleDetailPage } from '@/pages/vehicles/VehicleDetailPage';
import { AlertsPage } from '@/pages/alerts/AlertsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { NotificationsPage } from '@/pages/notifications/NotificationsPage';
import { UserManagementPage } from '@/pages/admin/UserManagementPage';
import { SettingsPage } from '@/pages/admin/SettingsPage';
import { AuditLogsPage } from '@/pages/admin/AuditLogsPage';
import type { UserRole } from '@/types';

export function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardByRole />} />
              <Route path="journeys" element={<JourneyListPage />} />
              <Route path="journeys/create" element={<CreateJourneyPage />} />
              <Route path="journeys/:id" element={<JourneyDetailPage />} />
              <Route
                path="vehicles"
                element={
                  <ProtectedRoute roles={['journey_manager', 'admin', 'system_admin']}>
                    <VehicleListPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="vehicles/:id"
                element={
                  <ProtectedRoute roles={['journey_manager', 'admin', 'system_admin']}>
                    <VehicleDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="alerts"
                element={
                  <ProtectedRoute roles={['journey_manager', 'admin', 'system_admin']}>
                    <AlertsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <ProtectedRoute roles={['journey_manager', 'admin', 'system_admin']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="admin/users"
                element={
                  <ProtectedRoute roles={['admin', 'system_admin']}>
                    <UserManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/settings"
                element={
                  <ProtectedRoute roles={['system_admin']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/audit"
                element={
                  <ProtectedRoute roles={['system_admin']}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

function DashboardByRole() {
  const { userRole } = useAuth();

  const dashboards: Record<string, React.ReactNode> = {
    driver: <DriverDashboard />,
    journey_manager: <JourneyManagerDashboard />,
    admin: <AdminDashboard />,
    system_admin: <SystemAdminDashboard />
  };

  return <>{dashboards[userRole || 'driver'] || <DriverDashboard />}</>;
}

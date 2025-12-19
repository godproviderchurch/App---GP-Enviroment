import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Seed from './pages/Seed';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ConfirmationProvider } from './contexts/ConfirmationContext';
import Events from './pages/Events';
import EventDetails from './pages/EventDetails';
import Ministries from './pages/Ministries';
import MinistryDetails from './pages/MinistryDetails';
import PrayerTower from './pages/PrayerTower';
import Profile from './pages/Profile';
import AdminUsers from './pages/AdminUsers';
import ManageRoles from './pages/ManageRoles';
import { WhatsappSettings } from './modules/whatsapp';
import { FEATURES } from './config/features';

import MySchedules from './pages/MySchedules';
import ManageSchedules from './pages/ManageSchedules';
import ScheduleDetails from './pages/ScheduleDetails';
import Unavailability from './pages/Unavailability';

import PendingApproval from './pages/PendingApproval';
import RequestAccess from './pages/RequestAccess';
import ChangePassword from './pages/ChangePassword';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading, profile } = useAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // If user is logged in but not approved, redirect to pending page
  // But allow access if we are already ON the pending page (handled by routing structure)
  if (profile && !profile.approved) {
    return <Navigate to="/pending-approval" replace />;
  }

  // If user must change password, redirect to change password page
  if (profile && profile.must_change_password) {
    return <Navigate to="/change-password" replace />;
  }

  return <>{children}</>;
}

function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <ConfirmationProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/seed" element={<Seed />} />

              <Route path="/pending-approval" element={
                <PendingApproval />
              } />

              <Route path="/request-access" element={
                <RequestAccess />
              } />

              <Route path="/change-password" element={
                <ChangePassword />
              } />

              <Route path="/" element={
                <ProtectedRoute>
                  <MainLayout />
                </ProtectedRoute>
              }>
                <Route index element={<Dashboard />} />
                <Route path="events" element={<Events />} />
                <Route path="events/:id" element={<EventDetails />} />
                <Route path="ministries" element={<Ministries />} />
                <Route path="ministries/:id" element={<MinistryDetails />} />
                <Route path="prayer-tower" element={<PrayerTower />} />
                <Route path="profile" element={<Profile />} />
                <Route path="admin/users" element={<AdminUsers />} />
                <Route path="admin/roles" element={<ManageRoles />} />
                {FEATURES.whatsapp && <Route path="admin/whatsapp" element={<WhatsappSettings />} />}

                <Route path="schedules" element={<MySchedules />} />
                <Route path="schedules/manage" element={<ManageSchedules />} />
                <Route path="schedules/:id" element={<ScheduleDetails />} />
                <Route path="unavailability" element={<Unavailability />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ConfirmationProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;

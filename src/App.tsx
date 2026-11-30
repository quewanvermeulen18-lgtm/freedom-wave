import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { PageLoader } from './components/ui/PageLoader';
import { RequireAdmin, RequireVerifiedUser } from './components/guards';
import { PublicLayout, RootLayout } from './components/layout/Layout';
import NotFound from './pages/public/NotFound';

const CheckAvailability = lazy(() => import('./pages/public/CheckAvailability'));
const PrivacyPolicy = lazy(() => import('./pages/public/Legal').then((m) => ({ default: m.PrivacyPolicy })));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const UpdatePassword = lazy(() => import('./pages/auth/UpdatePassword'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const DashboardLayout = lazy(() => import('./pages/dashboard/DashboardLayout').then((m) => ({ default: m.DashboardLayout })));
const ProfileGate = lazy(() => import('./pages/dashboard/DashboardLayout').then((m) => ({ default: m.ProfileGate })));
const Overview = lazy(() => import('./pages/dashboard/Overview'));
const ReferralLink = lazy(() => import('./pages/dashboard/ReferralLink'));
const Referrals = lazy(() => import('./pages/dashboard/Referrals'));
const Profile = lazy(() => import('./pages/dashboard/Profile'));
const Account = lazy(() => import('./pages/dashboard/Account'));
const ReferralLanding = lazy(() => import('./pages/public/ReferralLanding'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const ClaimAdmin = lazy(() => import('./pages/admin/ClaimAdmin'));
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const AdminLeads = lazy(() => import('./pages/admin/Leads'));
const AdminBookings = lazy(() => import('./pages/admin/Bookings'));
const AdminCustomers = lazy(() => import('./pages/admin/Customers'));
const AdminReferrals = lazy(() => import('./pages/admin/ReferralAnalytics'));
const AdminMessages = lazy(() => import('./pages/admin/Messages'));
const AdminPackages = lazy(() => import('./pages/admin/Packages'));
const AdminAreas = lazy(() => import('./pages/admin/ServiceAreas'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));
const AdminTeam = lazy(() => import('./pages/admin/Team'));
const AdminNotifications = lazy(() => import('./pages/admin/Notifications'));
const Welcome = lazy(() => import('./pages/auth/Welcome'));
const Terms = lazy(() => import('./pages/public/Legal').then((m) => ({ default: m.Terms })));

const s = (el: React.ReactNode) => <Suspense fallback={<PageLoader />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { index: true, element: s(<Welcome />) },
      { path: 'login', element: s(<Login />) },
      { path: 'register', element: s(<Register />) },
      { path: 'reset-password', element: s(<ResetPassword />) },
      { path: 'update-password', element: s(<UpdatePassword />) },
      { path: 'verify-email', element: s(<VerifyEmail />) },
      {
        path: 'dashboard',
        element: s(
          <RequireVerifiedUser>
            <DashboardLayout />
          </RequireVerifiedUser>,
        ),
        children: [
          {
            element: s(<ProfileGate />),
            children: [
              { index: true, element: s(<Overview />) },
              { path: 'referral-link', element: s(<ReferralLink />) },
              { path: 'referrals', element: s(<Referrals />) },
              { path: 'profile', element: s(<Profile />) },
              { path: 'account', element: s(<Account />) },
            ],
          },
        ],
      },
      { path: 'admin/claim', element: s(<ClaimAdmin />) },
      {
        path: 'admin',
        element: s(
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>,
        ),
        children: [
          { index: true, element: s(<AdminOverview />) },
          { path: 'leads', element: s(<AdminLeads />) },
          { path: 'bookings', element: s(<AdminBookings />) },
          { path: 'customers', element: s(<AdminCustomers />) },
          { path: 'referrals', element: s(<AdminReferrals />) },
          { path: 'messages', element: s(<AdminMessages />) },
          { path: 'packages', element: s(<AdminPackages />) },
          { path: 'areas', element: s(<AdminAreas />) },
          { path: 'settings', element: s(<AdminSettings />) },
          { path: 'team', element: s(<AdminTeam />) },
          { path: 'notifications', element: s(<AdminNotifications />) },
        ],
      },
      // The referral page uses the same look as the sign-in page, so it sits outside the public header and footer.
      { path: 'ref/:code', element: s(<ReferralLanding />) },
      {
        element: <PublicLayout />,
        children: [
          { path: 'home', element: <Navigate to="/" replace /> },
          { path: 'about', element: <Navigate to="/" replace /> },
          { path: 'packages', element: <Navigate to="/" replace /> },
          { path: 'coverage', element: <Navigate to="/" replace /> },
          { path: 'free-wifi-test', element: <Navigate to="/" replace /> },
          { path: 'referral-programme', element: <Navigate to="/" replace /> },
          { path: 'contact', element: <Navigate to="/" replace /> },
          { path: 'check-availability', element: s(<CheckAvailability />) },
          { path: 'privacy-policy', element: s(<PrivacyPolicy />) },
          { path: 'terms', element: s(<Terms />) },
          { path: ':slug', element: <Navigate to="/" replace /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

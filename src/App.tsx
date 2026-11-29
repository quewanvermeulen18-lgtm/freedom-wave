import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { PageLoader } from './components/ui/PageLoader';
import { RequireAdmin, RequireVerifiedUser } from './components/guards';
import { PublicLayout, RootLayout } from './components/layout/Layout';
import Home from './pages/public/Home';
import NotFound from './pages/public/NotFound';

const About = lazy(() => import('./pages/public/About'));
const Packages = lazy(() => import('./pages/public/Packages'));
const Coverage = lazy(() => import('./pages/public/Coverage'));
const FreeWifiTest = lazy(() => import('./pages/public/FreeWifiTest'));
const ReferralProgramme = lazy(() => import('./pages/public/ReferralProgramme'));
const Contact = lazy(() => import('./pages/public/Contact'));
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
const LocationPage = lazy(() => import('./pages/public/LocationPage'));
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
      {
        element: <PublicLayout />,
        children: [
          { path: 'home', element: <Home /> },
          { path: 'about', element: s(<About />) },
          { path: 'packages', element: s(<Packages />) },
          { path: 'coverage', element: s(<Coverage />) },
          { path: 'free-wifi-test', element: s(<FreeWifiTest />) },
          { path: 'referral-programme', element: s(<ReferralProgramme />) },
          { path: 'contact', element: s(<Contact />) },
          { path: 'check-availability', element: s(<CheckAvailability />) },
          { path: 'ref/:code', element: s(<ReferralLanding />) },
          { path: 'privacy-policy', element: s(<PrivacyPolicy />) },
          { path: 'terms', element: s(<Terms />) },
          { path: ':slug', element: s(<LocationPage />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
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
const Terms = lazy(() => import('./pages/public/Legal').then((m) => ({ default: m.Terms })));

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center pt-20 text-slate-400">
      <Loader2 className="size-7 animate-spin" aria-label="Loading" />
    </div>
  );
}

const s = (el: React.ReactNode) => <Suspense fallback={<PageLoader />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { index: true, element: <Home /> },
          { path: 'about', element: s(<About />) },
          { path: 'packages', element: s(<Packages />) },
          { path: 'coverage', element: s(<Coverage />) },
          { path: 'free-wifi-test', element: s(<FreeWifiTest />) },
          { path: 'referral-programme', element: s(<ReferralProgramme />) },
          { path: 'contact', element: s(<Contact />) },
          { path: 'check-availability', element: s(<CheckAvailability />) },
          { path: 'privacy-policy', element: s(<PrivacyPolicy />) },
          { path: 'terms', element: s(<Terms />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

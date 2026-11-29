import { Navigate } from 'react-router-dom';
import { PageLoader } from '../../components/ui/PageLoader';
import { useAuth } from '../../hooks/useAuth';
import Login from './Login';

/** The site opens on the login page. People who are already logged in go straight to their dashboard. */
export default function Welcome() {
  const { user, isAdmin, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  return <Login />;
}

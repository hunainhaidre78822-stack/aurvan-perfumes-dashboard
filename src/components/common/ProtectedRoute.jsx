import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { PageLoader } from './StateBlocks';

export default function ProtectedRoute() {
  const { loading, session, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!session || !isAdmin) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

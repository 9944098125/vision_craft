import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '@/components/ui';

function AuthGateLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
      <Spinner size="lg" tone="accent" label="Restoring session" />
    </div>
  );
}

/**
 * Protects authenticated routes and preserves the requested destination on redirect to /login.
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, initialized } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return <AuthGateLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children || <Outlet />;
}

/**
 * Redirects already-authenticated users away from login/register pages.
 */
export function GuestOnlyRoute({ children }) {
  const { isAuthenticated, initialized } = useSelector((state) => state.auth);
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/dashboard';

  if (!initialized) {
    return <AuthGateLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  return children || <Outlet />;
}

/**
 * Restricts routes to specific roles (must sit inside ProtectedRoute).
 */
export function RoleProtectedRoute({ allowedRoles = [], children }) {
  const { user, initialized, isAuthenticated } = useSelector((state) => state.auth);

  if (!initialized) {
    return <AuthGateLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children || <Outlet />;
}

import { Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from './useAuth';

export default function AdminRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return null;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return user.role === 'admin' ? (
    <Outlet />
  ) : (
    <Navigate
      to="/"
      replace
    />
  );
}

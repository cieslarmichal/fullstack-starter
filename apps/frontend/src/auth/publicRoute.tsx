import { type Location, Navigate, Outlet, useLocation } from 'react-router';

import { useAuth } from './useAuth';

// Pages for signed-out visitors. Signing in re-renders this guard, which then sends the user
// to the page they originally asked for, so the login form does not navigate on its own.
export default function PublicRoute() {
  const { user, isLoading } = useAuth();
  const { state } = useLocation() as Location<{ from?: Location } | null>;

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <Outlet />;
  }

  const home = user.role === 'admin' ? '/admin' : '/';

  return (
    <Navigate
      to={state?.from ?? home}
      replace
    />
  );
}

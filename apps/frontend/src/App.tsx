import { QueryClientProvider } from '@tanstack/react-query';
import { type ComponentType, StrictMode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { queryClient } from './api/queryClient';
import AdminRoute from './auth/adminRoute';
import PrivateRoute from './auth/privateRoute';
import PublicRoute from './auth/publicRoute';
import { useAuth } from './auth/useAuth';
import { TooltipProvider } from './components/ui/Tooltip';
import ErrorPage from './pages/ErrorPage';
import HomePage from './pages/HomePage';
import Root from './pages/Root';

function HomeRoute() {
  const { user } = useAuth();

  return user?.role === 'admin' ? (
    <Navigate
      to="/admin"
      replace
    />
  ) : (
    <HomePage />
  );
}

const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });

const router = createBrowserRouter([
  {
    path: '/',
    element: <Root />,
    errorElement: <ErrorPage />,
    HydrateFallback: () => null,
    children: [
      {
        // Errors of a single page are shown inside the layout.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <HomeRoute /> },
          { path: 'forgot-password', lazy: page(() => import('./pages/ForgotPasswordPage')) },
          { path: 'new-password', lazy: page(() => import('./pages/NewPasswordPage')) },
          { path: 'verify-email', lazy: page(() => import('./pages/VerifyEmailPage')) },
          { path: 'logout', lazy: page(() => import('./pages/LogoutPage')) },
          {
            element: <PublicRoute />,
            children: [
              { path: 'login', lazy: page(() => import('./pages/LoginPage')) },
              { path: 'register', lazy: page(() => import('./pages/RegisterPage')) },
            ],
          },
          {
            element: <PrivateRoute />,
            children: [{ path: 'profile', lazy: page(() => import('./pages/MyProfilePage')) }],
          },
          {
            path: 'admin',
            element: <AdminRoute />,
            children: [
              { index: true, lazy: page(() => import('./pages/AdminDashboardPage')) },
              { path: 'users', lazy: page(() => import('./pages/AdminUsersPage')) },
            ],
          },
          { path: '*', lazy: page(() => import('./pages/NotFoundPage')) },
        ],
      },
    ],
  },
]);

export default function App() {
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  );
}

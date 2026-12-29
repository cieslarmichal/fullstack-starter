import { useEffect } from 'react';
import { useNavigate } from 'react-router';

import { logoutUser } from '../api/queries/logout';

export default function LogoutPage() {
  const navigate = useNavigate();

  useEffect(() => {
    void logoutUser().then(() => navigate('/', { replace: true }));
  }, [navigate]);

  return <div>Logging out...</div>;
}

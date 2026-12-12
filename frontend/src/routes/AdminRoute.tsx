import { Navigate, Outlet } from 'react-router-dom';

import { useAuth } from '../features/auth/hooks/useAuth';

export function AdminRoute() {
    const {
        isAuthenticated,
        isAdmin,
    } = useAuth();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (!isAdmin) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <Outlet />;
}
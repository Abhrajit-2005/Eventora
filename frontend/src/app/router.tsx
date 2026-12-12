import {
    Routes,
    Route,
} from 'react-router-dom';

import { ProtectedRoute } from '../routes/ProtectedRoute';
import { AdminRoute } from '../routes/AdminRoute';
import { PublicOnlyRoute } from '../routes/PublicOnlyRoute';

import { AppLayout } from '../components/layout/AppLayout';

import { AuthPage } from '../features/auth/pages/AuthPage';

import { AdminLayout } from '../features/admin/components/AdminLayout';

import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { NotFoundPage } from '../pages/NotFound';

import {
    EventsPage,
} from '../features/events/pages/EventsPage';

import {
    MyBookingsPage,
} from '../features/bookings/pages/MyBookingsPage';

import {
    AdminDashboardPage,
} from '../features/admin/pages/AdminDashboardPage';

import {
    ManageEventsPage,
} from '../features/admin/pages/ManageEventsPage';

export function AppRouter() {
    return (
        <Routes>

            {/* Public authentication routes */}

            <Route element={<PublicOnlyRoute />}>

                <Route
                    path="/login"
                    element={
                        <AuthPage
                            key="login"
                            mode="login"
                        />
                    }
                />

                <Route
                    path="/register"
                    element={
                        <AuthPage
                            key="register"
                            mode="register"
                        />
                    }
                />

            </Route>

            {/* Authenticated routes */}

            <Route element={<ProtectedRoute />}>

                <Route element={<AppLayout />}>

                    <Route
                        index
                        element={<EventsPage />}
                    />

                    <Route
                        path="bookings"
                        element={<MyBookingsPage />}
                    />

                    <Route
                        path="unauthorized"
                        element={<UnauthorizedPage />}
                    />

                    {/* Administrator routes */}

                    <Route element={<AdminRoute />}>

                        <Route
                            path="admin"
                            element={<AdminLayout />}
                        >

                            <Route
                                index
                                element={<AdminDashboardPage />}
                            />

                            <Route
                                path="events"
                                element={<ManageEventsPage />}
                            />

                        </Route>

                    </Route>
                </Route>

            </Route>

            {/* Fallback route */}

            <Route
                path="*"
                element={<NotFoundPage />}
            />

        </Routes>
    );
}
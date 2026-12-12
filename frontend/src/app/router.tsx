import {
    Routes,
    Route,
} from 'react-router-dom';

import {
    Compass,
    TicketCheck,
    LayoutDashboard,
    CalendarDays,
} from 'lucide-react';

import { ProtectedRoute } from '../routes/ProtectedRoute';
import { AdminRoute } from '../routes/AdminRoute';
import { PublicOnlyRoute } from '../routes/PublicOnlyRoute';

import { AppLayout } from '../components/layout/AppLayout';

import { AuthPage } from '../features/auth/pages/AuthPage';

import { AdminLayout } from '../features/admin/components/AdminLayout';

import { PlaceholderPage } from '../pages/PlaceholderPage';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { NotFoundPage } from '../pages/NotFound';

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
                        element={
                            <PlaceholderPage
                                title="Explore Events"
                                description="Discover your next unforgettable experience."
                                icon={Compass}
                            />
                        }
                    />

                    <Route
                        path="bookings"
                        element={
                            <PlaceholderPage
                                title="My Bookings"
                                description="View and manage your event tickets."
                                icon={TicketCheck}
                            />
                        }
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
                                element={
                                    <PlaceholderPage
                                        title="Admin Dashboard"
                                        description="Manage events and monitor ticket inventory."
                                        icon={LayoutDashboard}
                                    />
                                }
                            />

                            <Route
                                path="events"
                                element={
                                    <PlaceholderPage
                                        title="Manage Events"
                                        description="Create, update and manage event inventory."
                                        icon={CalendarDays}
                                    />
                                }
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
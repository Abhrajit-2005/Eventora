import { Link } from 'react-router-dom';

import {
    LayoutDashboard,
    RefreshCw,
    ArrowRight,
    CalendarDays,
} from 'lucide-react';

import {
    useAuth,
} from '../../auth/hooks/useAuth';

import {
    useEvents,
} from '../../events/hooks/useEvents';

import {
    useCurrentTime,
} from '../../../hooks/useCurrentTime';

import {
    AdminStats,
} from '../components/AdminStats';

import {
    AdminEventTable,
} from '../components/AdminEventTable';

import {
    calculateAdminMetrics,
    getUpcomingEvents,
} from '../utils/admin-metrics';

import {
    EmptyState,
} from '../../../components/ui/EmptyState';

import {
    ErrorState,
} from '../../../components/ui/ErrorState';

export function AdminDashboardPage() {
    const { user } = useAuth();

    const {
        events,
        isLoading,
        error,
        refresh,
    } = useEvents();

    const now = useCurrentTime();

    const upcomingEvents =
        getUpcomingEvents(events, now);

    const metrics =
        calculateAdminMetrics(events, now);

    const previewEvents =
        upcomingEvents.slice(0, 5);

    return (
        <div className="space-y-8">

            {/* Page heading */}

            <div className="flex flex-wrap items-start justify-between gap-4">

                <div>

                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-primary-600">

                        <LayoutDashboard
                            size={17}
                            aria-hidden="true"
                        />

                        ADMIN WORKSPACE

                    </div>

                    <h1 className="text-3xl font-bold tracking-tight text-heading">
                        Dashboard overview
                    </h1>

                    <p className="mt-3 text-sm leading-relaxed text-muted">
                        Welcome back, {user?.name}.
                        Monitor your upcoming events and
                        ticket inventory.
                    </p>

                </div>

                <button
                    type="button"
                    onClick={refresh}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                >

                    <RefreshCw
                        size={17}
                        aria-hidden="true"
                        className={
                            isLoading ? 'animate-spin' : ''
                        }
                    />

                    Refresh

                </button>

            </div>

            {/* Scope information */}

            <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-primary-50 p-4 text-sm text-primary-700">

                <CalendarDays
                    size={19}
                    className="shrink-0"
                    aria-hidden="true"
                />

                <p>
                    Dashboard metrics represent upcoming,
                    non-deleted events and their current
                    available ticket inventory.
                </p>

            </div>

            {isLoading ? (

                <div aria-busy="true">

                    <p role="status" className="sr-only">
                        Loading administrator dashboard
                    </p>

                    <div className="grid gap-4 sm:grid-cols-2">

                        {[1, 2, 3, 4].map((item) => (
                            <div
                                key={item}
                                aria-hidden="true"
                                className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse"
                            >

                                <div className="h-12 w-12 rounded-xl bg-slate-200" />

                                <div className="h-4 w-32 rounded bg-slate-100" />

                                <div className="h-8 w-20 rounded bg-slate-200" />

                            </div>
                        ))}

                    </div>

                    <div className="mt-8 h-64 rounded-2xl border border-slate-200 bg-white motion-safe:animate-pulse" />

                </div>

            ) : error ? (

                <ErrorState
                    title="Unable to load dashboard"
                    message={error}
                    onRetry={refresh}
                />

            ) : (

                <>

                    <AdminStats metrics={metrics} />

                    <section aria-labelledby="admin-events-heading">

                        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

                            <div>

                                <h2
                                    id="admin-events-heading"
                                    className="text-xl font-bold text-heading"
                                >
                                    Upcoming events
                                </h2>

                                <p className="mt-1 text-sm text-muted">
                                    Showing up to five upcoming events.
                                </p>

                            </div>

                            <Link
                                to="/admin/events"
                                className="inline-flex items-center gap-2 text-sm font-semibold text-primary-600 transition hover:text-primary-700"
                            >

                                View all events

                                <ArrowRight
                                    size={17}
                                    aria-hidden="true"
                                />

                            </Link>

                        </div>

                        {previewEvents.length === 0 ? (

                            <EmptyState
                                title="No upcoming events"
                                description="Upcoming events will appear here when they are added to the system."
                            />

                        ) : (

                            <AdminEventTable
                                events={previewEvents}
                                now={now}
                            />

                        )}

                    </section>

                </>

            )}

        </div>
    );
}
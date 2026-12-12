import { useState } from 'react';

import {
    CalendarDays,
    RefreshCw,
    SearchX,
} from 'lucide-react';

import {
    useEvents,
} from '../../events/hooks/useEvents';

import {
    EventFilters,
} from '../../events/components/EventFilters';

import {
    buildEventFilters,
    initialFilterValues,
    type EventFilterValues,
} from '../../events/utils/events-filter';
import {
    AdminEventTable,
} from '../components/AdminEventTable';

import {
    getUpcomingEvents,
} from '../utils/admin-metrics';

import {
    useCurrentTime,
} from '../../../hooks/useCurrentTime';

import {
    EmptyState,
} from '../../../components/ui/EmptyState';

import {
    ErrorState,
} from '../../../components/ui/ErrorState';

export function ManageEventsPage() {
    const {
        events,
        isLoading,
        error,
        filters,
        hasFilters,
        applyFilters,
        refresh,
    } = useEvents();

    const [filterValues, setFilterValues] =
        useState<EventFilterValues>({
            ...initialFilterValues,
        });

    const [filterError, setFilterError] =
        useState<string | null>(null);

    const now = useCurrentTime();

    const upcomingEvents =
        getUpcomingEvents(events, now);

    function handleFilterChange(
        values: EventFilterValues,
    ) {
        setFilterValues(values);
        setFilterError(null);
    }

    function handleApplyFilters() {
        try {
            const nextFilters =
                buildEventFilters(filterValues);

            setFilterError(null);
            applyFilters(nextFilters);
        } catch (error) {
            setFilterError(
                error instanceof Error
                    ? error.message
                    : 'Invalid event filters.',
            );
        }
    }

    function handleClearFilters() {
        setFilterValues({
            ...initialFilterValues,
        });

        setFilterError(null);
        applyFilters({});
    }

    return (
        <div className="space-y-6">

            {/* Page heading */}

            <div className="flex flex-wrap items-start justify-between gap-4">

                <div>

                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-wider text-primary-600">

                        <CalendarDays
                            size={17}
                            aria-hidden="true"
                        />

                        EVENT MANAGEMENT

                    </div>

                    <h1 className="text-3xl font-bold tracking-tight text-heading">
                        Manage Events
                    </h1>

                    <p className="mt-3 text-sm leading-relaxed text-muted">
                        View upcoming events and manage
                        their ticket inventory.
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

            {/* Search and filters */}

            <EventFilters
                values={filterValues}
                error={filterError}
                activeCount={
                    Object.keys(filters).length
                }
                onChange={handleFilterChange}
                onApply={handleApplyFilters}
                onClear={handleClearFilters}
            />

            {/* Event results */}

            <section aria-busy={isLoading}>

                {!isLoading && !error && (
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

                        <p
                            role="status"
                            className="text-sm text-muted"
                        >

                            <strong className="text-heading">
                                {upcomingEvents.length}
                            </strong>

                            {' '}

                            {upcomingEvents.length === 1
                                ? 'event'
                                : 'events'}

                            {hasFilters
                                ? ' matching your filters'
                                : ' available for management'}

                        </p>

                        {hasFilters && (
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="text-sm font-medium text-primary-600 hover:underline"
                            >
                                Reset search
                            </button>
                        )}

                    </div>
                )}

                {isLoading ? (

                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                        <p role="status" className="sr-only">
                            Loading events
                        </p>

                        {[1, 2, 3, 4, 5].map((item) => (
                            <div
                                key={item}
                                aria-hidden="true"
                                className="flex items-center gap-4 border-b border-slate-100 p-6 motion-safe:animate-pulse"
                            >

                                <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-200" />

                                <div className="flex-1 space-y-3">

                                    <div className="h-4 w-2/3 rounded bg-slate-200" />

                                    <div className="h-3 w-1/3 rounded bg-slate-100" />

                                </div>

                                <div className="h-7 w-24 rounded-full bg-slate-100" />

                            </div>
                        ))}

                    </div>

                ) : error ? (

                    <ErrorState
                        title="Unable to load events"
                        message={error}
                        onRetry={refresh}
                    />

                ) : upcomingEvents.length === 0 ? (

                    hasFilters ? (

                        <EmptyState
                            icon={SearchX}
                            title="No matching events"
                            description="No upcoming events match your current filters. Try adjusting your search."
                            actionLabel="Clear filters"
                            onAction={handleClearFilters}
                        />

                    ) : (

                        <EmptyState
                            title="No upcoming events"
                            description="Events will appear here when they are added to the system."
                        />

                    )

                ) : (

                    <AdminEventTable
                        events={upcomingEvents}
                        now={now}
                    />

                )}

            </section>

        </div>
    );
}
import {
    useEffect,
    useState,
} from 'react';

import {
    CalendarDays,
    RefreshCw,
    SearchX,
} from 'lucide-react';

import { EventHero } from '../components/EventHero';
import { EventCard } from '../components/EventCard';

import {
    EventCardSkeleton,
} from '../components/EventCardSkeleton';

import {
    EventFilters,
} from '../components/EventFilters';

import { useEvents } from '../hooks/useEvents';

import {
    buildEventFilters,
    initialFilterValues,
    type EventFilterValues,
} from '../utils/events-filter';

import {
    EmptyState,
} from '../../../components/ui/EmptyState';

import {
    ErrorState,
} from '../../../components/ui/ErrorState';

export function EventsPage() {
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

    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => {
            window.clearInterval(timer);
        };
    }, []);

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
                    : 'Invalid search filters.',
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
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">

            <EventHero />

            <section
                id="upcoming-events"
                aria-labelledby="events-heading"
                className="mt-12 scroll-mt-28"
            >

                {/* Section heading */}

                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

                    <div>

                        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary-600">

                            <CalendarDays
                                size={17}
                                aria-hidden="true"
                            />

                            DISCOVER EXPERIENCES

                        </div>

                        <h2
                            id="events-heading"
                            className="text-3xl font-bold tracking-tight text-heading"
                        >
                            Upcoming events
                        </h2>

                        <p className="mt-2 text-muted">
                            Find something you'll love.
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
                                isLoading
                                    ? 'animate-spin'
                                    : ''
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

                {/* Search results */}

                <div aria-busy={isLoading}>

                    {!isLoading && !error && (
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

                            <p
                                role="status"
                                className="text-sm font-medium text-muted"
                            >
                                <span className="font-bold text-heading">
                                    {events.length}
                                </span>

                                {' '}

                                {events.length === 1
                                    ? 'event'
                                    : 'events'}

                                {hasFilters
                                    ? ' found'
                                    : ' available'}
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

                        <>
                            <p
                                role="status"
                                className="sr-only"
                            >
                                Loading events
                            </p>

                            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">

                                {Array.from(
                                    { length: 6 },
                                    (_, index) => (
                                        <EventCardSkeleton
                                            key={index}
                                        />
                                    ),
                                )}

                            </div>
                        </>

                    ) : error ? (

                        <ErrorState
                            title="Unable to load events"
                            message={error}
                            onRetry={refresh}
                        />

                    ) : events.length === 0 ? (

                        hasFilters ? (

                            <EmptyState
                                icon={SearchX}
                                title="No matching events"
                                description="We couldn't find any events matching your search. Try changing your filters or exploring all upcoming events."
                                actionLabel="Clear filters"
                                onAction={handleClearFilters}
                            />

                        ) : (

                            <EmptyState
                                title="No upcoming events"
                                description="New experiences are on the way. Check back again soon."
                                actionLabel="Refresh events"
                                onAction={refresh}
                            />

                        )

                    ) : (

                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">

                            {events.map((event) => (
                                <EventCard
                                    key={event.id}
                                    event={event}
                                    now={now}
                                />
                            ))}

                        </div>

                    )}

                </div>

            </section>

        </div>
    );
}
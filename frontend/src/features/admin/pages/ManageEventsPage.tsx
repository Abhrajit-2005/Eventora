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

import {
    Plus,
    CircleCheck,
    CircleAlert,
    X,
} from 'lucide-react';

import {
    AdminEventActions,
} from '../components/AdminEventActions';

import {
    EventFormDialog,
} from '../components/EventFormDialog';

import {
    AddSeatsDialog,
} from '../components/AddSeatsDialog';

import {
    DeleteEventDialog,
} from '../components/DeleteEventDialog';

import type { Event } from '../../../types/event';

type AdminDialogState =
    | { type: 'create' }
    | { type: 'edit'; event: Event }
    | { type: 'add-seats'; event: Event }
    | { type: 'delete'; event: Event }
    | null;

interface AdminFeedback {
    type: 'success' | 'error';
    message: string;
}

export function ManageEventsPage() {
    const [dialog, setDialog] =
        useState<AdminDialogState>(null);

    const [feedback, setFeedback] =
        useState<AdminFeedback | null>(null);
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

    function openCreateDialog() {
        setFeedback(null);
        setDialog({ type: 'create' });
    }

    function openEditDialog(event: Event) {
        setFeedback(null);
        setDialog({
            type: 'edit',
            event,
        });
    }

    function openAddSeatsDialog(event: Event) {
        setFeedback(null);
        setDialog({
            type: 'add-seats',
            event,
        });
    }

    function openDeleteDialog(event: Event) {
        setFeedback(null);
        setDialog({
            type: 'delete',
            event,
        });
    }

    function closeDialog() {
        setDialog(null);
    }

    function handleMutationSuccess(message: string) {
        setDialog(null);

        setFeedback({
            type: 'success',
            message,
        });

        refresh();
    }

    function handleMutationUncertain(message: string) {
        setDialog(null);

        setFeedback({
            type: 'error',
            message: `${message} Clear your search filters if necessary.`,
        });

        refresh();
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

                <div className="flex flex-wrap items-center gap-3">

                    <button
                        type="button"
                        onClick={refresh}
                        disabled={isLoading}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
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

                    <button
                        type="button"
                        onClick={openCreateDialog}
                        className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
                    >
                        <Plus
                            size={19}
                            aria-hidden="true"
                        />

                        Create event
                    </button>

                </div>

            </div>

            {/* Search and filters */}

            {feedback && (
                <div
                    role={
                        feedback.type === 'success'
                            ? 'status'
                            : 'alert'
                    }
                    className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${feedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-200 bg-red-50 text-red-700'
                        }`}
                >

                    {feedback.type === 'success' ? (
                        <CircleCheck
                            size={22}
                            className="shrink-0"
                            aria-hidden="true"
                        />
                    ) : (
                        <CircleAlert
                            size={22}
                            className="shrink-0"
                            aria-hidden="true"
                        />
                    )}

                    <p className="flex-1 leading-relaxed">
                        {feedback.message}
                    </p>

                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        aria-label="Dismiss notification"
                        className="rounded-lg p-1 hover:bg-black/5"
                    >
                        <X
                            size={18}
                            aria-hidden="true"
                        />
                    </button>

                </div>
            )}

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
                            description="Create your first event and start accepting ticket bookings."
                            actionLabel="Create event"
                            onAction={openCreateDialog}
                        />

                    )

                ) : (

                    <AdminEventTable
                        events={upcomingEvents}
                        now={now}
                        renderActions={(event) => (
                            <AdminEventActions
                                event={event}
                                onEdit={openEditDialog}
                                onAddSeats={openAddSeatsDialog}
                                onDelete={openDeleteDialog}
                            />
                        )}
                    />

                )}

            </section>

            {dialog?.type === 'create' && (
                <EventFormDialog
                    key="create"
                    onClose={closeDialog}
                    onSuccess={handleMutationSuccess}
                    onUncertain={handleMutationUncertain}
                />
            )}

            {dialog?.type === 'edit' && (
                <EventFormDialog
                    key={`edit-${dialog.event.id}`}
                    event={dialog.event}
                    onClose={closeDialog}
                    onSuccess={handleMutationSuccess}
                    onUncertain={handleMutationUncertain}
                />
            )}

            {dialog?.type === 'add-seats' && (
                <AddSeatsDialog
                    key={`seats-${dialog.event.id}`}
                    event={dialog.event}
                    onClose={closeDialog}
                    onSuccess={handleMutationSuccess}
                    onUncertain={handleMutationUncertain}
                />
            )}

            {dialog?.type === 'delete' && (
                <DeleteEventDialog
                    key={`delete-${dialog.event.id}`}
                    event={dialog.event}
                    onClose={closeDialog}
                    onSuccess={handleMutationSuccess}
                    onUncertain={handleMutationUncertain}
                />
            )}

        </div>
    );
}
import {
    useEffect,
    useState,
} from 'react';

import { Link } from 'react-router-dom';

import {
    Ticket,
    RefreshCw,
    CircleCheck,
    CircleAlert,
    X,
    ArrowRight,
} from 'lucide-react';

import { useBookings } from '../hooks/useBookings';

import {
    BookingSummary,
} from '../components/BookingSummary';

import {
    BookingCard,
} from '../components/BookingCard';

import {
    CancelBookingDialog,
} from '../components/CancelBookingDialog';

import {
    EmptyState,
} from '../../../components/ui/EmptyState';

import {
    ErrorState,
} from '../../../components/ui/ErrorState';

import {
    canCancelBooking,
} from '../../../utils/booking';

import type {
    Booking,
    BookingDetails,
} from '../../../types/booking';

type BookingFilter =
    'all' | 'confirmed' | 'cancelled';

interface Feedback {
    type: 'success' | 'error';
    message: string;
}

const filters: {
    label: string;
    value: BookingFilter;
}[] = [
        {
            label: 'All bookings',
            value: 'all',
        },
        {
            label: 'Confirmed',
            value: 'confirmed',
        },
        {
            label: 'Cancelled',
            value: 'cancelled',
        },
    ];

export function MyBookingsPage() {
    const {
        bookings,
        isLoading,
        error,
        refresh,
    } = useBookings();

    const [activeFilter, setActiveFilter] =
        useState<BookingFilter>('all');

    const [selectedBooking, setSelectedBooking] =
        useState<BookingDetails | null>(null);

    const [feedback, setFeedback] =
        useState<Feedback | null>(null);

    const [now, setNow] = useState(Date.now);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => {
            window.clearInterval(timer);
        };
    }, []);

    const filteredBookings =
        activeFilter === 'all'
            ? bookings
            : bookings.filter(
                (booking) =>
                    booking.status === activeFilter,
            );

    function handleCancel(
        booking: BookingDetails,
    ) {
        if (!canCancelBooking(booking, Date.now())) {
            refresh();
            return;
        }

        setFeedback(null);
        setSelectedBooking(booking);
    }

    function handleCloseDialog() {
        setSelectedBooking(null);
    }

    function handleCancellationSuccess(
        booking: Booking,
    ) {
        setSelectedBooking(null);

        setFeedback({
            type: 'success',
            message: `Booking #${booking.id} was cancelled successfully. ${booking.tickets} ${booking.tickets === 1
                    ? 'ticket has'
                    : 'tickets have'
                } been released back into the event inventory.`,
        });

        setActiveFilter('all');

        refresh();
    }

    function handleCancellationFailure(
        message: string,
    ) {
        setSelectedBooking(null);

        setFeedback({
            type: 'error',
            message,
        });

        refresh();
    }

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">

            {/* Page heading */}

            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

                <div>

                    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary-600">

                        <Ticket
                            size={18}
                            aria-hidden="true"
                        />

                        YOUR EXPERIENCES

                    </div>

                    <h1 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                        My Bookings
                    </h1>

                    <p className="mt-3 text-muted">
                        View and manage your event tickets.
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

            {/* Cancellation feedback */}

            {feedback && (
                <div
                    role={
                        feedback.type === 'success'
                            ? 'status'
                            : 'alert'
                    }
                    className={`mb-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${feedback.type === 'success'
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
                        className="rounded-md p-1 hover:bg-black/5"
                    >

                        <X
                            size={18}
                            aria-hidden="true"
                        />

                    </button>

                </div>
            )}

            {/* Loading state */}

            {isLoading ? (

                <div aria-busy="true">

                    <p role="status" className="sr-only">
                        Loading booking history
                    </p>

                    <div className="grid gap-4 sm:grid-cols-3">

                        {[1, 2, 3].map((item) => (
                            <div
                                key={item}
                                aria-hidden="true"
                                className="h-28 rounded-2xl border border-slate-200 bg-white motion-safe:animate-pulse"
                            />
                        ))}

                    </div>

                    <div className="mt-8 space-y-5">

                        {[1, 2, 3].map((item) => (
                            <div
                                key={item}
                                aria-hidden="true"
                                className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 motion-safe:animate-pulse"
                            >

                                <div className="h-5 w-40 rounded bg-slate-200" />

                                <div className="h-7 w-2/3 rounded bg-slate-200" />

                                <div className="h-4 w-1/2 rounded bg-slate-100" />

                                <div className="h-4 w-1/3 rounded bg-slate-100" />

                                <div className="border-t border-slate-100 pt-4">

                                    <div className="h-8 w-32 rounded bg-slate-200" />

                                </div>

                            </div>
                        ))}

                    </div>

                </div>

            ) : error ? (

                <ErrorState
                    title="Unable to load bookings"
                    message={error}
                    onRetry={refresh}
                />

            ) : (

                <>

                    {/* Booking summary */}

                    <BookingSummary
                        bookings={bookings}
                    />

                    {/* Status filters */}

                    <div className="mb-6 mt-8 flex flex-wrap items-center justify-between gap-4">

                        <div
                            role="group"
                            aria-label="Filter bookings by status"
                            className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5"
                        >

                            {filters.map((filter) => (
                                <button
                                    key={filter.value}
                                    type="button"
                                    aria-pressed={
                                        activeFilter === filter.value
                                    }
                                    onClick={() =>
                                        setActiveFilter(
                                            filter.value,
                                        )
                                    }
                                    className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${activeFilter === filter.value
                                            ? 'bg-primary-600 text-white'
                                            : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                >

                                    {filter.label}

                                </button>
                            ))}

                        </div>

                        <p
                            role="status"
                            className="text-sm text-muted"
                        >

                            {filteredBookings.length}{' '}

                            {filteredBookings.length === 1
                                ? 'booking'
                                : 'bookings'}

                        </p>

                    </div>

                    {/* Booking list */}

                    {bookings.length === 0 ? (

                        <>

                            <EmptyState
                                icon={Ticket}
                                title="No bookings yet"
                                description="You haven't booked any events yet. Discover exciting experiences and reserve your first ticket."
                            />

                            <div className="mt-5 text-center">

                                <Link
                                    to="/"
                                    className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
                                >

                                    Explore events

                                    <ArrowRight
                                        size={17}
                                        aria-hidden="true"
                                    />

                                </Link>

                            </div>

                        </>

                    ) : filteredBookings.length === 0 ? (

                        <EmptyState
                            icon={Ticket}
                            title={`No ${activeFilter} bookings`}
                            description="There are no bookings matching the selected status."
                            actionLabel="View all bookings"
                            onAction={() =>
                                setActiveFilter('all')
                            }
                        />

                    ) : (

                        <div className="space-y-5">

                            {filteredBookings.map((booking) => (
                                <BookingCard
                                    key={booking.id}
                                    booking={booking}
                                    now={now}
                                    onCancel={handleCancel}
                                />
                            ))}

                        </div>

                    )}

                </>

            )}

            {/* Cancellation dialog */}

            {selectedBooking && (
                <CancelBookingDialog
                    key={selectedBooking.id}
                    booking={selectedBooking}
                    now={now}
                    onClose={handleCloseDialog}
                    onSuccess={handleCancellationSuccess}
                    onFailure={handleCancellationFailure}
                />
            )}

        </div>
    );
}
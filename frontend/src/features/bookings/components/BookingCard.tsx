import {
    CalendarDays,
    MapPin,
    Ticket,
    Clock3,
    CircleCheck,
    CircleX,
    Info,
} from 'lucide-react';

import type {
    BookingDetails,
} from '../../../types/booking';

import {
    formatDateTime,
    hasEventStarted,
} from '../../../utils/datetime';

import {
    formatCurrency,
} from '../../../utils/currency';

import {
    canCancelBooking,
} from '../../../utils/booking';

interface BookingCardProps {
    booking: BookingDetails;
    now: number;
    onCancel: (booking: BookingDetails) => void;
}

export function BookingCard({
    booking,
    now,
    onCancel,
}: BookingCardProps) {
    const { event } = booking;

    const isConfirmed =
        booking.status === 'confirmed';

    const cancellationAllowed =
        canCancelBooking(booking, now);

    const eventStarted =
        hasEventStarted(event.eventDateTime, now);

    const StatusIcon =
        isConfirmed ? CircleCheck : CircleX;

    return (
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">

            <div className="p-5 sm:p-6">

                {/* Booking header */}

                <div className="flex flex-wrap items-start justify-between gap-4">

                    <div className="flex items-start gap-4">

                        <div className="shrink-0 rounded-2xl bg-primary-50 p-4 text-primary-600">

                            <Ticket
                                size={30}
                                aria-hidden="true"
                            />

                        </div>

                        <div className="min-w-0">

                            <p className="text-xs font-semibold tracking-wider text-muted">
                                BOOKING #{booking.id}
                            </p>

                            <h2 className="mt-1 break-words text-xl font-bold text-heading">
                                {event.name}
                            </h2>

                            <p className="mt-1 text-sm text-muted">
                                {event.category} · {event.eventCode}
                            </p>

                        </div>

                    </div>

                    <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${isConfirmed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                    >

                        <StatusIcon
                            size={15}
                            aria-hidden="true"
                        />

                        {booking.status}

                    </span>

                </div>

                {/* Event information */}

                <div className="mt-6 grid gap-4 text-sm text-slate-600 sm:grid-cols-2">

                    <div className="flex items-start gap-3">

                        <CalendarDays
                            size={18}
                            className="shrink-0 text-primary-600"
                            aria-hidden="true"
                        />

                        <div>
                            <p className="text-xs text-muted">
                                Event date and time
                            </p>

                            <p className="mt-1 font-medium">
                                {formatDateTime(
                                    event.eventDateTime,
                                )}
                            </p>
                        </div>

                    </div>

                    <div className="flex items-start gap-3">

                        <MapPin
                            size={18}
                            className="shrink-0 text-primary-600"
                            aria-hidden="true"
                        />

                        <div>
                            <p className="text-xs text-muted">
                                Venue
                            </p>

                            <p className="mt-1 break-words font-medium">
                                {event.venue}
                            </p>
                        </div>

                    </div>

                    <div className="flex items-start gap-3">

                        <Clock3
                            size={18}
                            className="shrink-0 text-primary-600"
                            aria-hidden="true"
                        />

                        <div>
                            <p className="text-xs text-muted">
                                Booked on
                            </p>

                            <p className="mt-1 font-medium">
                                {formatDateTime(
                                    booking.bookedAt,
                                )}
                            </p>
                        </div>

                    </div>

                </div>

                {/* Soft-deleted event information */}

                {event.deletedAt !== null && (
                    <div className="mt-5 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">

                        <Info
                            size={16}
                            className="shrink-0"
                            aria-hidden="true"
                        />

                        This event is no longer listed for new
                        bookings. Your booking remains available
                        in your history.

                    </div>
                )}

            </div>

            {/* Ticket and price summary */}

            <div className="flex flex-wrap items-center justify-between gap-5 border-t border-slate-200 bg-slate-50/60 p-5 sm:px-6">

                <div>

                    <p className="text-xs text-muted">
                        Tickets booked
                    </p>

                    <p className="mt-1 font-semibold text-heading">
                        {booking.tickets}{' '}
                        {booking.tickets === 1
                            ? 'ticket'
                            : 'tickets'}
                    </p>

                </div>

                <div>

                    <p className="text-xs text-muted">
                        Original booking price
                    </p>

                    <p className="mt-1 break-all text-xl font-bold text-heading">
                        {formatCurrency(
                            booking.totalPricePaise,
                        )}
                    </p>

                </div>

                {cancellationAllowed ? (

                    <button
                        type="button"
                        onClick={() => onCancel(booking)}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >

                        <CircleX
                            size={17}
                            aria-hidden="true"
                        />

                        Cancel booking

                    </button>

                ) : isConfirmed && eventStarted ? (

                    <span className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-600">
                        Cancellation closed
                    </span>

                ) : !isConfirmed ? (

                    <span className="text-xs font-medium text-muted">
                        Booking cancelled
                    </span>

                ) : null}

            </div>

        </article>
    );
}
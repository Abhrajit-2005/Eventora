import {
    CalendarDays,
    Clock3,
    MapPin,
    Ticket,
    ArrowUpRight,
} from 'lucide-react';

import type { Event } from '../../../types/event';

import {
    formatDate,
    formatTime,
} from '../../../utils/datetime';

import {
    formatCurrency,
} from '../../../utils/currency';

import {
    getBookingUnavailableReason,
} from '../../../utils/booking';

import { EventArtwork } from './EventArtwork';

interface EventCardProps {
    event: Event;
    now: number;
    onBook?: (event: Event) => void;
}

export function EventCard({
    event,
    now,
    onBook,
}: EventCardProps) {
    const unavailableReason =
        getBookingUnavailableReason(event, now);

    const available = unavailableReason === null;

    const lowInventory =
        available && event.seatsAvailable <= 10;

    const statusClass = !available
        ? 'bg-red-50 text-red-700'
        : lowInventory
            ? 'bg-amber-50 text-amber-700'
            : 'bg-emerald-50 text-emerald-700';

    const statusText = unavailableReason ??
        `${event.seatsAvailable} seats available`;

    return (
        <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">

            <div className="relative">

                <EventArtwork category={event.category} />

                <span className="absolute left-4 top-4 max-w-[80%] truncate rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
                    {event.category}
                </span>

            </div>

            <div className="flex flex-1 flex-col p-5">

                <p className="text-xs font-semibold tracking-wider text-slate-500">
                    {event.eventCode}
                </p>

                <h2 className="mt-2 break-words text-xl font-bold tracking-tight text-heading">
                    {event.name}
                </h2>

                <div className="mt-5 space-y-3 text-sm text-slate-600">

                    <div className="flex items-start gap-3">

                        <CalendarDays
                            size={17}
                            className="mt-0.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                        />

                        <span>
                            {formatDate(event.eventDateTime)}
                        </span>

                    </div>

                    <div className="flex items-start gap-3">

                        <Clock3
                            size={17}
                            className="mt-0.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                        />

                        <span>
                            {formatTime(event.eventDateTime)}
                        </span>

                    </div>

                    <div className="flex items-start gap-3">

                        <MapPin
                            size={17}
                            className="mt-0.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                        />

                        <span className="break-words">
                            {event.venue}
                        </span>

                    </div>

                </div>

                <div className="my-5">

                    <span
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${statusClass}`}
                    >

                        <span className="h-1.5 w-1.5 rounded-full bg-current" />

                        {statusText}

                    </span>

                </div>

                <div className="mt-auto border-t border-slate-100 pt-5">

                    <p className="text-xs font-medium text-muted">
                        Price per ticket
                    </p>

                    <p className="mt-1 break-words text-2xl font-bold text-heading">

                        {event.ticketPricePaise === 0
                            ? 'Free'
                            : formatCurrency(
                                event.ticketPricePaise,
                            )}

                    </p>

                    <button
                        type="button"
                        disabled={!available || !onBook}
                        onClick={() => onBook?.(event)}
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-primary-700 disabled:bg-slate-100 disabled:text-slate-500"
                    >

                        <Ticket
                            size={18}
                            aria-hidden="true"
                        />

                        {unavailableReason ??
                            (onBook
                                ? 'Book tickets'
                                : 'Booking coming soon')}

                        {available && onBook && (
                            <ArrowUpRight
                                size={16}
                                aria-hidden="true"
                            />
                        )}

                    </button>

                </div>

            </div>

        </article>
    );
}
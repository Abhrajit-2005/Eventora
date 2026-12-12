import type { ReactNode } from 'react';

import {
    CalendarDays,
    MapPin,
} from 'lucide-react';

import type { Event } from '../../../types/event';

import {
    formatDateTime,
} from '../../../utils/datetime';

import {
    formatCurrency,
} from '../../../utils/currency';

import {
    getBookingUnavailableReason,
} from '../../../utils/booking';

interface AdminEventTableProps {
    events: Event[];
    now: number;
    renderActions?: (event: Event) => ReactNode;
}

export function AdminEventTable({
    events,
    now,
    renderActions,
}: AdminEventTableProps) {
    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            <div className="overflow-x-auto">

                <table className="w-full min-w-[720px] text-left text-sm">

                    <caption className="sr-only">
                        Upcoming events and ticket inventory
                    </caption>

                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">

                        <tr>

                            <th scope="col" className="px-5 py-4">
                                Event
                            </th>

                            <th scope="col" className="px-5 py-4">
                                Schedule
                            </th>

                            <th scope="col" className="px-5 py-4">
                                Price
                            </th>

                            <th scope="col" className="px-5 py-4">
                                Seats
                            </th>

                            <th scope="col" className="px-5 py-4">
                                Status
                            </th>

                            {renderActions && (
                                <th scope="col" className="px-5 py-4">
                                    Actions
                                </th>
                            )}

                        </tr>

                    </thead>

                    <tbody className="divide-y divide-slate-100">

                        {events.map((event) => {
                            const unavailableReason =
                                getBookingUnavailableReason(
                                    event,
                                    now,
                                );

                            const isAvailable =
                                unavailableReason === null;

                            const lowInventory =
                                isAvailable &&
                                event.seatsAvailable <= 10;

                            const statusClass = !isAvailable
                                ? 'bg-red-50 text-red-700'
                                : lowInventory
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-emerald-50 text-emerald-700';

                            return (
                                <tr
                                    key={event.id}
                                    className="transition hover:bg-slate-50"
                                >

                                    <th
                                        scope="row"
                                        className="px-5 py-5 font-normal"
                                    >

                                        <div className="flex items-center gap-3">

                                            <div className="shrink-0 rounded-xl bg-primary-50 p-3 text-primary-600">
                                                <CalendarDays
                                                    size={20}
                                                    aria-hidden="true"
                                                />
                                            </div>

                                            <div>

                                                <p className="font-semibold text-heading">
                                                    {event.name}
                                                </p>

                                                <p className="mt-1 text-xs text-muted">
                                                    {event.eventCode} · {event.category}
                                                </p>

                                            </div>

                                        </div>

                                    </th>

                                    <td className="px-5 py-5">

                                        <p className="whitespace-nowrap font-medium text-slate-700">
                                            {formatDateTime(
                                                event.eventDateTime,
                                            )}
                                        </p>

                                        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">

                                            <MapPin
                                                size={13}
                                                aria-hidden="true"
                                            />

                                            {event.venue}

                                        </p>

                                    </td>

                                    <td className="whitespace-nowrap px-5 py-5 font-semibold text-heading">

                                        {event.ticketPricePaise === 0
                                            ? 'Free'
                                            : formatCurrency(
                                                event.ticketPricePaise,
                                            )}

                                    </td>

                                    <td className="px-5 py-5 font-semibold tabular-nums text-heading">
                                        {event.seatsAvailable.toLocaleString('en-IN')}
                                    </td>

                                    <td className="px-5 py-5">

                                        <span
                                            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${statusClass}`}
                                        >

                                            <span className="h-1.5 w-1.5 rounded-full bg-current" />

                                            {unavailableReason ??
                                                (lowInventory
                                                    ? 'Limited seats'
                                                    : 'Available')}

                                        </span>

                                    </td>

                                    {renderActions && (
                                        <td className="px-5 py-5">

                                            {renderActions(event)}

                                        </td>
                                    )}

                                </tr>
                            );
                        })}

                    </tbody>

                </table>

            </div>

        </div>
    );
}
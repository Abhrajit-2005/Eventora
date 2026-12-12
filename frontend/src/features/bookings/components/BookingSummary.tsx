import {
    Ticket,
    CircleCheck,
    CircleX,
} from 'lucide-react';

import type {
    BookingDetails,
} from '../../../types/booking';

interface BookingSummaryProps {
    bookings: BookingDetails[];
}

export function BookingSummary({
    bookings,
}: BookingSummaryProps) {
    const confirmed = bookings.filter(
        (booking) => booking.status === 'confirmed',
    ).length;

    const cancelled = bookings.filter(
        (booking) => booking.status === 'cancelled',
    ).length;

    const stats = [
        {
            label: 'Total bookings',
            value: bookings.length,
            icon: Ticket,
            classes: 'bg-indigo-50 text-indigo-600',
        },
        {
            label: 'Confirmed',
            value: confirmed,
            icon: CircleCheck,
            classes: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Cancelled',
            value: cancelled,
            icon: CircleX,
            classes: 'bg-red-50 text-red-600',
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            {stats.map((stat) => (
                <div
                    key={stat.label}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >

                    <div
                        className={`rounded-xl p-3 ${stat.classes}`}
                    >
                        <stat.icon
                            size={26}
                            aria-hidden="true"
                        />
                    </div>

                    <div>
                        <p className="text-sm text-muted">
                            {stat.label}
                        </p>

                        <p className="mt-1 text-3xl font-bold text-heading">
                            {stat.value}
                        </p>
                    </div>

                </div>
            ))}

        </div>
    );
}
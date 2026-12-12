import {
    CalendarDays,
    Ticket,
    CircleCheck,
    CircleAlert,
} from 'lucide-react';

import type {
    AdminMetrics,
} from '../utils/admin-metrics';

interface AdminStatsProps {
    metrics: AdminMetrics;
}

const numberFormatter = new Intl.NumberFormat('en-IN');

export function AdminStats({
    metrics,
}: AdminStatsProps) {
    const stats = [
        {
            label: 'Upcoming events',
            value: metrics.upcomingEvents,
            description: 'Scheduled future events',
            icon: CalendarDays,
            classes: 'bg-indigo-50 text-indigo-600',
        },
        {
            label: 'Available seats',
            value: metrics.availableSeats,
            description: 'Across upcoming events',
            icon: Ticket,
            classes: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Bookable events',
            value: metrics.bookableEvents,
            description: 'Events accepting bookings',
            icon: CircleCheck,
            classes: 'bg-blue-50 text-blue-600',
        },
        {
            label: 'Sold-out events',
            value: metrics.soldOutEvents,
            description: 'Events with no seats left',
            icon: CircleAlert,
            classes: 'bg-amber-50 text-amber-600',
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {stats.map((stat) => (
                <article
                    key={stat.label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >

                    <div className="flex items-start justify-between gap-3">

                        <div
                            className={`rounded-xl p-3 ${stat.classes}`}
                        >
                            <stat.icon
                                size={24}
                                aria-hidden="true"
                            />
                        </div>

                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                            Upcoming
                        </span>

                    </div>

                    <p className="mt-5 text-sm font-medium text-muted">
                        {stat.label}
                    </p>

                    <p className="mt-2 break-all text-3xl font-bold tracking-tight text-heading">
                        {numberFormatter.format(stat.value)}
                    </p>

                    <p className="mt-2 text-xs text-muted">
                        {stat.description}
                    </p>

                </article>
            ))}

        </div>
    );
}
import type { ReactNode } from 'react';

import {
    Ticket,
    CalendarDays,
    ShieldCheck,
    TicketCheck,
    ArrowUpRight,
} from 'lucide-react';

interface AuthLayoutProps {
    children: ReactNode;
}

const features = [
    {
        icon: CalendarDays,
        title: 'Discover exciting events',
        description: 'Find experiences that match your interests.',
    },
    {
        icon: TicketCheck,
        title: 'Seamless ticket booking',
        description: 'Reserve your seats in just a few clicks.',
    },
    {
        icon: ShieldCheck,
        title: 'Manage your bookings',
        description: 'Keep track of all your upcoming experiences.',
    },
];

export function AuthLayout({
    children,
}: AuthLayoutProps) {
    return (
        <main className="grid min-h-screen bg-white lg:grid-cols-2">

            <aside className="relative hidden overflow-hidden bg-indigo-950 p-12 text-white lg:flex lg:flex-col lg:justify-between xl:p-16">

                <div
                    aria-hidden="true"
                    className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10"
                />

                <div
                    aria-hidden="true"
                    className="absolute -bottom-48 -left-40 h-[500px] w-[500px] rounded-full border border-white/10"
                />

                <div className="relative flex items-center gap-3">
                    <div className="rounded-xl bg-white/15 p-3">
                        <Ticket size={26} aria-hidden="true" />
                    </div>

                    <span className="text-2xl font-bold tracking-tight">
                        eventora.
                    </span>
                </div>

                <div className="relative max-w-xl py-16">

                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm text-indigo-200">
                        Your gateway to unforgettable experiences
                        <ArrowUpRight size={16} aria-hidden="true" />
                    </div>

                    <h2 className="text-4xl font-bold leading-tight tracking-tight xl:text-6xl">
                        Great experiences start here.
                    </h2>

                    <p className="mt-6 text-lg leading-relaxed text-indigo-200">
                        Discover incredible events, secure your tickets
                        and create memories that last a lifetime.
                    </p>

                    <div className="mt-12 space-y-6">
                        {features.map((feature) => (
                            <div
                                key={feature.title}
                                className="flex items-start gap-4"
                            >
                                <div className="rounded-xl bg-white/10 p-3">
                                    <feature.icon
                                        size={22}
                                        aria-hidden="true"
                                    />
                                </div>

                                <div>
                                    <h3 className="font-semibold">
                                        {feature.title}
                                    </h3>

                                    <p className="mt-1 text-sm text-indigo-200">
                                        {feature.description}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="relative text-sm text-indigo-300">
                    Eventora — Discover. Book. Experience.
                </p>

            </aside>

            <section className="flex items-center justify-center px-6 py-12 sm:px-12">

                <div className="w-full max-w-md">

                    <div className="mb-10 flex items-center gap-3 lg:hidden">
                        <div className="rounded-xl bg-primary-600 p-3 text-white">
                            <Ticket size={24} aria-hidden="true" />
                        </div>

                        <span className="text-2xl font-bold text-heading">
                            eventora.
                        </span>
                    </div>

                    {children}

                </div>

            </section>

        </main>
    );
}
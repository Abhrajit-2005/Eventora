import {
    Ticket,
    Sparkles,
    ArrowDown,
    CalendarDays,
} from 'lucide-react';

export function EventHero() {
    return (
        <section className="relative isolate overflow-hidden rounded-3xl bg-indigo-950 px-6 py-12 text-white sm:px-10 lg:px-14 lg:py-16">

            <div
                aria-hidden="true"
                className="absolute -right-24 -top-32 h-96 w-96 rounded-full border border-white/10"
            />

            <div
                aria-hidden="true"
                className="absolute -bottom-52 right-20 h-[500px] w-[500px] rounded-full border border-white/10"
            />

            <div className="relative grid items-center gap-10 lg:grid-cols-[1.5fr_1fr]">

                <div>

                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium tracking-wide text-indigo-200">

                        <Sparkles
                            size={15}
                            aria-hidden="true"
                        />

                        THE WORLD IS YOUR STAGE

                    </div>

                    <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                        Your next experience awaits.
                    </h1>

                    <p className="mt-5 max-w-xl text-base leading-relaxed text-indigo-200 sm:text-lg">
                        From live concerts to sporting spectacles,
                        discover incredible events and make
                        memories that last a lifetime.
                    </p>

                    <a
                        href="#upcoming-events"
                        className="mt-8 inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-100"
                    >

                        Explore events

                        <ArrowDown
                            size={18}
                            aria-hidden="true"
                        />

                    </a>

                </div>

                <div
                    aria-hidden="true"
                    className="relative hidden min-h-64 items-center justify-center lg:flex"
                >

                    <div className="absolute h-64 w-64 rounded-full border border-white/15" />

                    <div className="absolute h-52 w-52 rounded-full bg-white/5" />

                    <div className="absolute rotate-12 rounded-3xl border border-white/20 bg-indigo-800 p-9 text-indigo-200 shadow-2xl">

                        <CalendarDays size={96} strokeWidth={1.3} />

                    </div>

                    <div className="relative -translate-x-6 -rotate-12 rounded-3xl border border-white/30 bg-indigo-500 p-8 shadow-2xl">

                        <Ticket size={104} strokeWidth={1.4} />

                    </div>

                    <Sparkles
                        size={34}
                        className="absolute right-10 top-2 text-indigo-300"
                    />

                </div>

            </div>

        </section>
    );
}
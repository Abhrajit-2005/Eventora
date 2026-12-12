export function EventCardSkeleton() {
    return (
        <div
            aria-hidden="true"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white motion-safe:animate-pulse"
        >

            <div className="h-44 bg-slate-200" />

            <div className="space-y-4 p-5">

                <div className="h-3 w-20 rounded bg-slate-200" />

                <div className="h-6 w-4/5 rounded bg-slate-200" />

                <div className="h-4 w-2/3 rounded bg-slate-100" />

                <div className="h-4 w-1/2 rounded bg-slate-100" />

                <div className="h-4 w-3/4 rounded bg-slate-100" />

                <div className="h-7 w-36 rounded-full bg-slate-100" />

                <div className="border-t border-slate-100 pt-5">

                    <div className="h-3 w-24 rounded bg-slate-100" />

                    <div className="mt-3 h-7 w-28 rounded bg-slate-200" />

                    <div className="mt-5 h-11 w-full rounded-xl bg-slate-200" />

                </div>

            </div>

        </div>
    );
}
import type { LucideIcon } from 'lucide-react';

import { Construction } from 'lucide-react';

interface PlaceholderPageProps {
    title: string;
    description: string;
    icon: LucideIcon;
}

export function PlaceholderPage({
    title,
    description,
    icon: Icon,
}: PlaceholderPageProps) {
    return (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

            <div className="mb-8">

                <h1 className="text-3xl font-bold tracking-tight text-heading">
                    {title}
                </h1>

                <p className="mt-2 text-muted">
                    {description}
                </p>

            </div>

            <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">

                <div className="mb-5 rounded-2xl bg-primary-50 p-5 text-primary-600">
                    <Icon
                        size={36}
                        aria-hidden="true"
                    />
                </div>

                <h2 className="text-xl font-semibold text-heading">
                    {title}
                </h2>

                <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
                    This feature is currently being developed.
                </p>

                <div className="mt-6 flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-xs font-medium text-amber-700">

                    <Construction
                        size={16}
                        aria-hidden="true"
                    />

                    Under development

                </div>

            </div>

        </section>
    );
}
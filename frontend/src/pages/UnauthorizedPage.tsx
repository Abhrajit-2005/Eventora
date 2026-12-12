import { Link } from 'react-router-dom';

import {
    ShieldAlert,
    ArrowLeft,
} from 'lucide-react';

export function UnauthorizedPage() {
    return (
        <section className="flex min-h-[70vh] items-center justify-center px-6 py-12">

            <div className="max-w-md text-center">

                <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-red-50 text-red-600">
                    <ShieldAlert
                        size={48}
                        aria-hidden="true"
                    />
                </div>

                <p className="font-semibold text-red-600">
                    ERROR 403
                </p>

                <h1 className="mt-3 text-3xl font-bold text-heading">
                    Access denied
                </h1>

                <p className="mt-4 leading-relaxed text-muted">
                    You do not have permission to access
                    this page. Please return to your dashboard.
                </p>

                <Link
                    to="/"
                    className="mt-8 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 font-medium text-white transition hover:bg-primary-700"
                >
                    <ArrowLeft
                        size={18}
                        aria-hidden="true"
                    />

                    Back to Explore
                </Link>

            </div>

        </section>
    );
}
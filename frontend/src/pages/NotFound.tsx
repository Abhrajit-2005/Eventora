import { Link } from 'react-router-dom';

import {
    MapPinOff,
    ArrowLeft,
} from 'lucide-react';

import { useAuth } from '../features/auth/hooks/useAuth';

export function NotFoundPage() {
    const { isAuthenticated } = useAuth();

    return (
        <main className="flex min-h-screen items-center justify-center bg-surface px-6">

            <div className="max-w-md text-center">

                <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-primary-50 text-primary-600">

                    <MapPinOff
                        size={48}
                        aria-hidden="true"
                    />

                </div>

                <p className="text-7xl font-bold tracking-tight text-primary-600">
                    404
                </p>

                <h1 className="mt-4 text-3xl font-bold text-heading">
                    Page not found
                </h1>

                <p className="mt-4 leading-relaxed text-muted">
                    The page you are looking for may have
                    been moved, removed or never existed.
                </p>

                <Link
                    to={isAuthenticated ? '/' : '/login'}
                    className="mt-8 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-6 py-3 font-medium text-white transition hover:bg-primary-700"
                >
                    <ArrowLeft
                        size={18}
                        aria-hidden="true"
                    />

                    {isAuthenticated
                        ? 'Back to Explore'
                        : 'Back to Login'}
                </Link>

            </div>

        </main>
    );
}
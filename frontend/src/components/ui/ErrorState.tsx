import {
    CircleAlert,
    RefreshCw,
} from 'lucide-react';

interface ErrorStateProps {
    title?: string;
    message: string;
    onRetry?: () => void;
}

export function ErrorState({
    title = 'Something went wrong',
    message,
    onRetry,
}: ErrorStateProps) {
    return (
        <div
            role="alert"
            className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-red-200 bg-white p-8 text-center"
        >

            <div className="mb-5 rounded-2xl bg-red-50 p-5 text-red-600">
                <CircleAlert
                    size={36}
                    aria-hidden="true"
                />
            </div>

            <h2 className="text-xl font-semibold text-heading">
                {title}
            </h2>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                {message}
            </p>

            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-primary-700"
                >
                    <RefreshCw
                        size={16}
                        aria-hidden="true"
                    />

                    Try again
                </button>
            )}

        </div>
    );
}
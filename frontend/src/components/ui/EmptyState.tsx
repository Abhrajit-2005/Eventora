import {
    CalendarX,
    type LucideIcon,
} from 'lucide-react';

interface EmptyStateProps {
    title: string;
    description: string;
    icon?: LucideIcon;
    actionLabel?: string;
    onAction?: () => void;
}

export function EmptyState({
    title,
    description,
    icon: Icon = CalendarX,
    actionLabel,
    onAction,
}: EmptyStateProps) {
    return (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">

            <div className="mb-5 rounded-2xl bg-primary-50 p-5 text-primary-600">
                <Icon size={36} aria-hidden="true" />
            </div>

            <h2 className="text-xl font-semibold text-heading">
                {title}
            </h2>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                {description}
            </p>

            {actionLabel && onAction && (
                <button
                    type="button"
                    onClick={onAction}
                    className="mt-6 rounded-xl bg-primary-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-primary-700"
                >
                    {actionLabel}
                </button>
            )}

        </div>
    );
}
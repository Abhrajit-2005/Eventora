import {
    useRef,
    useState,
} from 'react';

import {
    Trash2,
    CircleAlert,
    LoaderCircle,
    Info,
} from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';

import {
    adminEventsApi,
} from '../api/admin-events.api';

import {
    getMutationFailure,
} from '../utils/mutation-error';

import type { Event } from '../../../types/event';

interface DeleteEventDialogProps {
    event: Event;
    onClose: () => void;
    onSuccess: (message: string) => void;
    onUncertain: (message: string) => void;
}

export function DeleteEventDialog({
    event,
    onClose,
    onSuccess,
    onUncertain,
}: DeleteEventDialogProps) {
    const [error, setError] =
        useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const submittingRef = useRef(false);

    function handleClose() {
        if (!submittingRef.current) {
            onClose();
        }
    }

    async function handleDelete() {
        if (submittingRef.current) {
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setError(null);

        try {
            await adminEventsApi.remove(event.id);
        } catch (error) {
            const failure =
                getMutationFailure(error);

            submittingRef.current = false;
            setIsSubmitting(false);

            if (failure.uncertain) {
                onUncertain(failure.message);
            } else {
                setError(failure.message);
            }

            return;
        }

        submittingRef.current = false;
        setIsSubmitting(false);

        onSuccess(
            `Event "${event.name}" deleted successfully. Existing booking history has been preserved.`,
        );
    }

    return (
        <Dialog
            title="Delete event?"
            description="Please confirm this action."
            onClose={handleClose}
            isPending={isSubmitting}
        >
            <div
                className="space-y-5"
                aria-busy={isSubmitting}
            >

                <div className="rounded-xl bg-slate-50 p-5">

                    <p className="text-xs font-semibold text-muted">
                        {event.eventCode}
                    </p>

                    <h3 className="mt-2 text-xl font-bold text-heading">
                        {event.name}
                    </h3>

                    <p className="mt-2 text-sm text-muted">
                        {event.category} · {event.venue}
                    </p>

                </div>

                <p className="text-sm leading-relaxed text-slate-600">
                    This event will be removed from upcoming
                    event listings. Customers will no longer
                    be able to book tickets for it.
                </p>

                <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">

                    <Info
                        size={18}
                        className="shrink-0"
                        aria-hidden="true"
                    />

                    <p>
                        Existing customer bookings will remain
                        in their booking history. Deleting an
                        event does not automatically cancel
                        those bookings. The event code cannot
                        be reused.
                    </p>

                </div>

                {error && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700"
                    >
                        <CircleAlert
                            size={18}
                            className="shrink-0"
                            aria-hidden="true"
                        />

                        {error}
                    </div>
                )}

                <div className="flex gap-3">

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isSubmitting}
                        className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                        Keep event
                    </button>

                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={isSubmitting}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >

                        {isSubmitting ? (
                            <>
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                                Deleting...
                            </>
                        ) : (
                            <>
                                <Trash2
                                    size={18}
                                    aria-hidden="true"
                                />
                                Delete event
                            </>
                        )}

                    </button>

                </div>

            </div>
        </Dialog>
    );
}
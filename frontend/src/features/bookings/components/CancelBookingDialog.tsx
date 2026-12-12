import {
    useState,
    useRef,
} from 'react';

import {
    CircleAlert,
    LoaderCircle,
    Info,
} from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';

import { bookingsApi } from '../api/bookings.api';

import {
    normalizeApiError,
} from '../../../api/api-error';

import {
    canCancelBooking,
} from '../../../utils/booking';

import {
    formatCurrency,
} from '../../../utils/currency';

import type {
    Booking,
    BookingDetails,
} from '../../../types/booking';

interface CancelBookingDialogProps {
    booking: BookingDetails;
    now: number;
    onClose: () => void;
    onSuccess: (booking: Booking) => void;
    onFailure: (message: string) => void;
}

export function CancelBookingDialog({
    booking,
    now,
    onClose,
    onSuccess,
    onFailure,
}: CancelBookingDialogProps) {
    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const submittingRef = useRef(false);

    const eligible =
        canCancelBooking(booking, now);

    function handleClose() {
        if (!submittingRef.current) {
            onClose();
        }
    }

    async function handleCancel() {
        if (submittingRef.current) {
            return;
        }

        if (!canCancelBooking(booking, Date.now())) {
            onFailure(
                'This booking can no longer be cancelled.',
            );

            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);

        let cancelledBooking: Booking;

        try {
            cancelledBooking =
                await bookingsApi.cancel(booking.id);
        } catch (error) {
            const apiError =
                normalizeApiError(error);

            const unknownOutcome =
                apiError.status === 0 ||
                apiError.status >= 500 ||
                apiError.code === 'INVALID_RESPONSE';

            submittingRef.current = false;
            setIsSubmitting(false);

            onFailure(
                unknownOutcome
                    ? 'We could not confirm the cancellation result. Your booking history is being refreshed. Check its status before retrying.'
                    : apiError.message,
            );

            return;
        }

        submittingRef.current = false;
        setIsSubmitting(false);

        onSuccess(cancelledBooking);
    }

    return (
        <Dialog
            title="Cancel booking?"
            description="Please confirm your decision."
            onClose={handleClose}
            isPending={isSubmitting}
        >

            <div
                className="space-y-5"
                aria-busy={isSubmitting}
            >

                <div className="flex items-start gap-3">

                    <div className="shrink-0 rounded-xl bg-red-50 p-3 text-red-600">

                        <CircleAlert
                            size={26}
                            aria-hidden="true"
                        />

                    </div>

                    <p className="text-sm leading-relaxed text-slate-600">
                        Are you sure you want to cancel your
                        booking for this event?
                    </p>

                </div>

                <div className="space-y-4 rounded-xl bg-slate-50 p-5">

                    <div>

                        <p className="text-xs font-semibold tracking-wide text-muted">
                            BOOKING #{booking.id}
                        </p>

                        <h3 className="mt-2 text-lg font-bold text-heading">
                            {booking.event.name}
                        </h3>

                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">

                        <span className="text-muted">
                            Tickets to release
                        </span>

                        <span className="font-semibold">
                            {booking.tickets}
                        </span>

                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-sm">

                        <span className="text-muted">
                            Original booking price
                        </span>

                        <span className="font-semibold">
                            {formatCurrency(
                                booking.totalPricePaise,
                            )}
                        </span>

                    </div>

                </div>

                <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">

                    <Info
                        size={18}
                        className="shrink-0"
                        aria-hidden="true"
                    />

                    <p>
                        Your reserved tickets will be released
                        back into the available inventory.
                        This action cannot be undone.
                    </p>

                </div>

                {!eligible && (
                    <p
                        role="alert"
                        className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                    >
                        This booking is no longer eligible
                        for cancellation.
                    </p>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isSubmitting}
                        className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                        Keep booking
                    </button>

                    <button
                        type="button"
                        onClick={handleCancel}
                        disabled={!eligible || isSubmitting}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
                    >

                        {isSubmitting ? (
                            <>
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                    aria-hidden="true"
                                />

                                Cancelling...
                            </>
                        ) : (
                            'Confirm cancellation'
                        )}

                    </button>

                </div>

            </div>

        </Dialog>
    );
}
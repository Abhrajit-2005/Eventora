import {
    useRef,
    useState,
    type FormEvent,
} from 'react';

import {
    CalendarDays,
    MapPin,
    Minus,
    Plus,
    TicketCheck,
    LoaderCircle,
    CircleAlert,
    ShieldCheck,
    RefreshCw,
} from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';

import { bookingsApi } from '../api/bookings.api';

import {
    normalizeApiError,
} from '../../../api/api-error';

import {
    formatCurrency,
    calculateTotalPrice,
} from '../../../utils/currency';

import {
    formatDateTime,
} from '../../../utils/datetime';

import {
    canBookEvent,
    isValidTicketQuantity,
    getBookingUnavailableReason,
} from '../../../utils/booking';

import type { Event } from '../../../types/event';
import type { Booking } from '../../../types/booking';

interface BookingDialogProps {
    event: Event;
    now: number;
    isRefreshing: boolean;
    inventoryError: string | null;
    eventMissing: boolean;
    onClose: () => void;
    onSuccess: (booking: Booking) => void;
    onRefresh: () => void;
}

export function BookingDialog({
    event,
    now,
    isRefreshing,
    inventoryError,
    eventMissing,
    onClose,
    onSuccess,
    onRefresh,
}: BookingDialogProps) {
    const [quantity, setQuantity] = useState('1');

    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const [error, setError] =
        useState<string | null>(null);

    const [uncertainOutcome, setUncertainOutcome] =
        useState(false);

    const submittingRef = useRef(false);

    const tickets = /^\d+$/.test(quantity)
        ? Number(quantity)
        : Number.NaN;

    const quantityValid = isValidTicketQuantity(
        tickets,
        event.seatsAvailable,
    );

    const unavailableReason = eventMissing
        ? 'This event is no longer available in the current results.'
        : getBookingUnavailableReason(event, now);

    let total: number | null = null;

    if (quantityValid) {
        try {
            total = calculateTotalPrice(
                event.ticketPricePaise,
                tickets,
            );
        } catch {
            total = null;
        }
    }

    const canSubmit =
        quantityValid &&
        total !== null &&
        unavailableReason === null &&
        !isSubmitting &&
        !isRefreshing &&
        !inventoryError &&
        !uncertainOutcome;

    function updateQuantity(value: string) {
        setQuantity(value);

        if (!uncertainOutcome) {
            setError(null);
        }
    }

    function handleClose() {
        if (!submittingRef.current) {
            onClose();
        }
    }

    async function handleSubmit(
        formEvent: FormEvent<HTMLFormElement>,
    ) {
        formEvent.preventDefault();

        if (
            submittingRef.current ||
            !canSubmit
        ) {
            return;
        }

        // Recheck using the actual submission time.
        if (!canBookEvent(event, Date.now())) {
            setError(
                'This event is no longer available for booking.',
            );

            onRefresh();
            return;
        }

        submittingRef.current = true;

        setIsSubmitting(true);
        setError(null);

        let booking: Booking;

        try {
            booking = await bookingsApi.create(
                event.id,
                {
                    tickets,
                },
            );
        } catch (caughtError) {
            const apiError =
                normalizeApiError(caughtError);

            const outcomeUnknown =
                apiError.status === 0 ||
                apiError.status >= 500 ||
                apiError.code === 'INVALID_RESPONSE';

            if (outcomeUnknown) {
                setUncertainOutcome(true);

                setError(
                    'We could not confirm the booking result. Check My Bookings before attempting another booking.',
                );
            } else {
                setError(apiError.message);
            }

            // Refresh the latest available inventory.
            onRefresh();

            submittingRef.current = false;
            setIsSubmitting(false);

            return;
        }

        submittingRef.current = false;
        setIsSubmitting(false);

        onSuccess(booking);
    }

    const quantityControlsDisabled =
        isSubmitting ||
        isRefreshing ||
        !!inventoryError ||
        !!unavailableReason ||
        uncertainOutcome;

    return (
        <Dialog
            title="Book your tickets"
            description="Your next experience starts here."
            onClose={handleClose}
            isPending={isSubmitting}
        >

            <form
                onSubmit={handleSubmit}
                className="space-y-6"
                noValidate
                aria-busy={isSubmitting || isRefreshing}
            >

                {/* Selected event */}

                <div className="rounded-xl border border-indigo-100 bg-primary-50 p-5">

                    <p className="text-xs font-semibold uppercase tracking-wider text-primary-700">
                        {event.category} · {event.eventCode}
                    </p>

                    <h3 className="mt-2 text-xl font-bold text-heading">
                        {event.name}
                    </h3>

                    <div className="mt-4 space-y-2 text-sm text-slate-600">

                        <div className="flex items-start gap-2">

                            <CalendarDays
                                size={17}
                                className="shrink-0 text-primary-600"
                                aria-hidden="true"
                            />

                            {formatDateTime(
                                event.eventDateTime,
                            )}

                        </div>

                        <div className="flex items-start gap-2">

                            <MapPin
                                size={17}
                                className="shrink-0 text-primary-600"
                                aria-hidden="true"
                            />

                            {event.venue}

                        </div>

                    </div>

                </div>

                {/* Inventory */}

                <div className="flex flex-wrap items-center justify-between gap-2">

                    <span className="text-sm text-muted">
                        Available seats
                    </span>

                    {isRefreshing ? (
                        <span
                            role="status"
                            className="flex items-center gap-2 text-sm text-muted"
                        >
                            <LoaderCircle
                                size={16}
                                className="animate-spin"
                                aria-hidden="true"
                            />

                            Updating inventory...
                        </span>
                    ) : inventoryError || eventMissing ? (
                        <span className="text-sm text-red-600">
                            Inventory unavailable
                        </span>
                    ) : (
                        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700">
                            {event.seatsAvailable} remaining
                        </span>
                    )}

                </div>

                {inventoryError && (
                    <div
                        role="alert"
                        className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800"
                    >
                        <p>
                            Unable to refresh inventory.
                            Please try again before booking.
                        </p>

                        <button
                            type="button"
                            onClick={onRefresh}
                            disabled={isSubmitting}
                            className="mt-3 inline-flex items-center gap-2 font-semibold underline"
                        >
                            <RefreshCw
                                size={15}
                                aria-hidden="true"
                            />

                            Refresh inventory
                        </button>
                    </div>
                )}

                {/* Ticket quantity */}

                <div className="border-t border-slate-200 pt-5">

                    <div className="flex flex-wrap items-center justify-between gap-4">

                        <div>

                            <label
                                htmlFor="ticket-quantity"
                                className="font-semibold text-heading"
                            >
                                Ticket quantity
                            </label>

                            <p className="mt-1 text-xs text-muted">
                                Select the number of tickets.
                            </p>

                        </div>

                        <div className="flex items-center gap-2">

                            <button
                                type="button"
                                onClick={() =>
                                    updateQuantity(
                                        String(tickets - 1),
                                    )
                                }
                                disabled={
                                    quantityControlsDisabled ||
                                    !Number.isSafeInteger(tickets) ||
                                    tickets <= 1
                                }
                                aria-label="Decrease ticket quantity"
                                className="rounded-lg border border-slate-200 p-3 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                                <Minus
                                    size={18}
                                    aria-hidden="true"
                                />
                            </button>

                            <input
                                id="ticket-quantity"
                                type="text"
                                inputMode="numeric"
                                value={quantity}
                                onChange={(e) =>
                                    updateQuantity(
                                        e.target.value,
                                    )
                                }
                                disabled={
                                    quantityControlsDisabled
                                }
                                aria-invalid={!quantityValid}
                                aria-describedby={
                                    !quantityValid
                                        ? 'ticket-quantity-error'
                                        : undefined
                                }
                                className="w-20 rounded-lg border border-slate-300 px-2 py-3 text-center font-semibold focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    updateQuantity(
                                        String(tickets + 1),
                                    )
                                }
                                disabled={
                                    quantityControlsDisabled ||
                                    !quantityValid ||
                                    tickets >=
                                    event.seatsAvailable
                                }
                                aria-label="Increase ticket quantity"
                                className="rounded-lg border border-slate-200 p-3 text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                            >
                                <Plus
                                    size={18}
                                    aria-hidden="true"
                                />
                            </button>

                        </div>

                    </div>

                    {!quantityValid && (
                        <p
                            id="ticket-quantity-error"
                            className="mt-3 text-sm text-red-600"
                        >
                            {event.seatsAvailable > 0
                                ? `Enter a whole number between 1 and ${event.seatsAvailable}.`
                                : 'No tickets are currently available.'}
                        </p>
                    )}

                </div>

                {/* Price breakdown */}

                <div className="space-y-4 rounded-xl bg-slate-50 p-5">

                    <div className="flex items-center justify-between gap-3 text-sm">

                        <span className="text-muted">
                            Price per ticket
                        </span>

                        <span className="font-medium">
                            {formatCurrency(
                                event.ticketPricePaise,
                            )}
                        </span>

                    </div>

                    <div className="flex items-center justify-between text-sm">

                        <span className="text-muted">
                            Tickets
                        </span>

                        <span className="font-medium">
                            {quantityValid
                                ? `× ${tickets}`
                                : '—'}
                        </span>

                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">

                        <span className="font-semibold">
                            Total amount
                        </span>

                        <span
                            aria-live="polite"
                            className="break-all text-2xl font-bold text-primary-700"
                        >
                            {total !== null
                                ? formatCurrency(total)
                                : '—'}
                        </span>

                    </div>

                </div>

                {quantityValid && total === null && (
                    <p role="alert" className="text-sm text-red-600">
                        The total price exceeds the supported limit.
                        Reduce the ticket quantity.
                    </p>
                )}

                {/* Error feedback */}

                {(error || unavailableReason) && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                    >

                        <CircleAlert
                            size={19}
                            className="shrink-0"
                            aria-hidden="true"
                        />

                        <div>
                            {error && <p>{error}</p>}

                            {unavailableReason && (
                                <p className={error ? 'mt-2' : ''}>
                                    {unavailableReason}
                                </p>
                            )}
                        </div>

                    </div>
                )}

                {/* Submit */}

                <button
                    type="submit"
                    disabled={!canSubmit}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3.5 font-semibold text-white transition hover:bg-primary-700 disabled:opacity-50"
                >

                    {isSubmitting ? (
                        <>
                            <LoaderCircle
                                size={20}
                                className="animate-spin"
                                aria-hidden="true"
                            />

                            Confirming booking...
                        </>
                    ) : (
                        <>
                            <TicketCheck
                                size={20}
                                aria-hidden="true"
                            />

                            Confirm booking
                        </>
                    )}

                </button>

                <p className="flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted">

                    <ShieldCheck
                        size={16}
                        className="shrink-0 text-emerald-600"
                        aria-hidden="true"
                    />

                    Final availability and pricing are
                    verified by the server.

                </p>

            </form>

        </Dialog>
    );
}
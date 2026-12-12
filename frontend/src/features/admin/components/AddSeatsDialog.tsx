import {
    useRef,
    useState,
    type FormEvent,
} from 'react';

import {
    PlusCircle,
    LoaderCircle,
    CircleAlert,
} from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';

import {
    adminEventsApi,
} from '../api/admin-events.api';

import {
    parseSeatCount,
} from '../utils/event-form';

import {
    getMutationFailure,
} from '../utils/mutation-error';

import type { Event } from '../../../types/event';

interface AddSeatsDialogProps {
    event: Event;
    onClose: () => void;
    onSuccess: (message: string) => void;
    onUncertain: (message: string) => void;
}

export function AddSeatsDialog({
    event,
    onClose,
    onSuccess,
    onUncertain,
}: AddSeatsDialogProps) {
    const [quantity, setQuantity] = useState('');

    const [error, setError] =
        useState<string | null>(null);

    const [isSubmitting, setIsSubmitting] =
        useState(false);

    const submittingRef = useRef(false);

    let seats: number | null = null;

    try {
        seats = parseSeatCount(quantity, 1);
    } catch {
        seats = null;
    }

    const estimatedInventory =
        seats === null
            ? null
            : event.seatsAvailable + seats;

    const valid =
        estimatedInventory !== null &&
        Number.isSafeInteger(estimatedInventory);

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
            !valid ||
            seats === null
        ) {
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setError(null);

        let updatedEvent: Event;

        try {
            updatedEvent =
                await adminEventsApi.addSeats(
                    event.id,
                    seats,
                );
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
            `${seats} seats added to "${updatedEvent.name}". Available inventory: ${updatedEvent.seatsAvailable}.`,
        );
    }

    return (
        <Dialog
            title="Add seats"
            description="Increase available ticket inventory."
            onClose={handleClose}
            isPending={isSubmitting}
        >
            <form
                onSubmit={handleSubmit}
                className="space-y-5"
                aria-busy={isSubmitting}
            >

                <div className="rounded-xl bg-slate-50 p-5">

                    <p className="text-sm text-muted">
                        {event.eventCode}
                    </p>

                    <h3 className="mt-1 font-bold text-heading">
                        {event.name}
                    </h3>

                    <p className="mt-5 text-sm text-muted">
                        Current available seats
                    </p>

                    <p className="mt-1 text-3xl font-bold text-heading">
                        {event.seatsAvailable.toLocaleString('en-IN')}
                    </p>

                </div>

                <div>

                    <label
                        htmlFor="additional-seats"
                        className="mb-2 block text-sm font-medium text-heading"
                    >
                        Additional seats
                    </label>

                    <input
                        id="additional-seats"
                        type="text"
                        inputMode="numeric"
                        placeholder="Enter seat quantity"
                        value={quantity}
                        onChange={(e) => {
                            setQuantity(e.target.value);
                            setError(null);
                        }}
                        disabled={isSubmitting}
                        aria-invalid={
                            quantity !== '' && !valid
                        }
                        className="w-full rounded-xl border border-slate-300 px-4 py-3 text-heading focus:border-primary-500 focus:ring-4 focus:ring-primary-100"
                    />

                    {quantity !== '' && !valid && (
                        <p className="mt-2 text-xs text-red-600">
                            Enter a positive whole number
                            within the supported inventory limit.
                        </p>
                    )}

                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 p-4">

                    <span className="text-sm font-medium text-emerald-800">
                        Estimated available seats
                    </span>

                    <span className="text-2xl font-bold text-emerald-700">
                        {valid
                            ? estimatedInventory?.toLocaleString('en-IN')
                            : '—'}
                    </span>

                </div>

                <p className="text-xs leading-relaxed text-muted">
                    Actual inventory is calculated atomically
                    by the server and may change if customers
                    book or cancel tickets concurrently.
                </p>

                {error && (
                    <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700"
                    >
                        <CircleAlert
                            size={18}
                            className="shrink-0"
                            aria-hidden="true"
                        />

                        {error}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={!valid || isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >

                    {isSubmitting ? (
                        <>
                            <LoaderCircle
                                size={18}
                                className="animate-spin"
                                aria-hidden="true"
                            />
                            Adding seats...
                        </>
                    ) : (
                        <>
                            <PlusCircle
                                size={18}
                                aria-hidden="true"
                            />
                            Add seats
                        </>
                    )}

                </button>

            </form>
        </Dialog>
    );
}
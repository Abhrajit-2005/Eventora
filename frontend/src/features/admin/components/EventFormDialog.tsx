import {
    useRef,
    useState,
    type FormEvent,
} from 'react';

import {
    LoaderCircle,
    Save,
    CircleAlert,
    Info,
} from 'lucide-react';

import { Dialog } from '../../../components/ui/Dialog';

import {
    adminEventsApi,
} from '../api/admin-events.api';

import {
    getEventFormValues,
    buildCreateEventInput,
    buildUpdateEventInput,
    type EventFormValues,
} from '../utils/event-form';

import {
    getMutationFailure,
} from '../utils/mutation-error';

import type { Event } from '../../../types/event';

interface EventFormDialogProps {
    event?: Event;
    onClose: () => void;
    onSuccess: (message: string) => void;
    onUncertain: (message: string) => void;
}

const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-heading focus:border-primary-500 focus:ring-4 focus:ring-primary-100 disabled:bg-slate-100';

interface Field {
    name: keyof EventFormValues;
    label: string;
    placeholder?: string;
    type?: string;
    inputMode?: 'decimal' | 'numeric';
}

const fields: Field[] = [
    {
        name: 'eventCode',
        label: 'Event code',
        placeholder: 'MUSIC001',
    },
    {
        name: 'name',
        label: 'Event name',
        placeholder: 'The Music Festival',
    },
    {
        name: 'venue',
        label: 'Venue',
        placeholder: 'Enter event venue',
    },
    {
        name: 'category',
        label: 'Category',
        placeholder: 'Concert, Sports, Conference...',
    },
    {
        name: 'eventDateTime',
        label: 'Event date and time (local time)',
        type: 'datetime-local',
    },
    {
        name: 'ticketPrice',
        label: 'Ticket price (₹)',
        placeholder: '0.00',
        inputMode: 'decimal',
    },
];

export function EventFormDialog({
    event,
    onClose,
    onSuccess,
    onUncertain,
}: EventFormDialogProps) {
    const isEdit = !!event;

    const [values, setValues] = useState(
        () => getEventFormValues(event),
    );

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

    function update(
        field: keyof EventFormValues,
        value: string,
    ) {
        setValues((previous) => ({
            ...previous,
            [field]: value,
        }));

        setError(null);
    }

    async function handleSubmit(
        formEvent: FormEvent<HTMLFormElement>,
    ) {
        formEvent.preventDefault();

        if (submittingRef.current) {
            return;
        }

        let createInput;
        let updateInput;

        try {
            if (event) {
                updateInput =
                    buildUpdateEventInput(
                        values,
                        event,
                    );

                if (
                    Object.keys(updateInput).length === 0
                ) {
                    setError('No changes to save.');
                    return;
                }
            } else {
                createInput =
                    buildCreateEventInput(values);
            }
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Invalid event details.',
            );

            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setError(null);

        let savedEvent: Event;

        try {
            if (event && updateInput) {
                savedEvent =
                    await adminEventsApi.update(
                        event.id,
                        updateInput,
                    );
            } else if (createInput) {
                savedEvent =
                    await adminEventsApi.create(
                        createInput,
                    );
            } else {
                throw new Error(
                    'Missing event details.',
                );
            }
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
            `Event "${savedEvent.name}" ${isEdit
                ? 'updated'
                : 'created'
            } successfully.`,
        );
    }

    const visibleFields: Field[] = isEdit
        ? fields
        : [
            ...fields,
            {
                name: 'seatsAvailable',
                label: 'Initial available seats',
                placeholder: '100',
                inputMode: 'numeric',
            },
        ];

    return (
        <Dialog
            title={
                isEdit
                    ? 'Edit event'
                    : 'Create event'
            }
            description={
                isEdit
                    ? 'Update your event information.'
                    : 'Add a new experience to Eventora.'
            }
            onClose={handleClose}
            isPending={isSubmitting}
        >
            <form
                onSubmit={handleSubmit}
                className="space-y-5"
                noValidate
                aria-busy={isSubmitting}
            >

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

                {visibleFields.map((field) => (
                    <div key={field.name}>

                        <label
                            htmlFor={`event-${field.name}`}
                            className="mb-2 block text-sm font-medium text-heading"
                        >
                            {field.label}
                        </label>

                        <input
                            id={`event-${field.name}`}
                            type={field.type ?? 'text'}
                            inputMode={field.inputMode}
                            placeholder={field.placeholder}
                            value={values[field.name]}
                            onChange={(e) =>
                                update(
                                    field.name,
                                    e.target.value,
                                )
                            }
                            disabled={isSubmitting}
                            required
                            className={inputClass}
                        />

                    </div>
                ))}

                <p className="text-xs leading-relaxed text-muted">
                    Only upcoming events appear in the
                    discovery and management pages.
                    Zero-price events are free.
                </p>

                {isEdit && (
                    <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-sm text-blue-700">

                        <Info
                            size={18}
                            className="shrink-0"
                            aria-hidden="true"
                        />

                        <p>
                            Seat inventory is managed
                            separately through Add Seats.
                            Editing event information will
                            not overwrite available seats.
                        </p>

                    </div>
                )}

                <div className="flex gap-3 border-t border-slate-200 pt-5">

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isSubmitting}
                        className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-3 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50"
                    >
                        {isSubmitting ? (
                            <>
                                <LoaderCircle
                                    size={18}
                                    className="animate-spin"
                                    aria-hidden="true"
                                />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save
                                    size={18}
                                    aria-hidden="true"
                                />

                                {isEdit
                                    ? 'Save changes'
                                    : 'Create event'}
                            </>
                        )}
                    </button>

                </div>

            </form>
        </Dialog>
    );
}
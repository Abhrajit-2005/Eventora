import type {
    Event,
    CreateEventInput,
    UpdateEventInput,
} from '../../../types/event';

import {
    rupeesToPaise,
    paiseToRupees,
} from '../../../utils/currency';

import {
    toDateTimeLocal,
    localDateTimeToISO,
} from '../../../utils/datetime';

export interface EventFormValues {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDateTime: string;
    ticketPrice: string;
    seatsAvailable: string;
}

export function getEventFormValues(
    event?: Event,
): EventFormValues {
    if (!event) {
        return {
            eventCode: '',
            name: '',
            venue: '',
            category: '',
            eventDateTime: '',
            ticketPrice: '',
            seatsAvailable: '',
        };
    }

    return {
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,

        eventDateTime:
            toDateTimeLocal(event.eventDateTime),

        ticketPrice:
            paiseToRupees(event.ticketPricePaise),

        seatsAvailable:
            String(event.seatsAvailable),
    };
}

function required(
    value: string,
    field: string,
): string {
    const result = value.trim();

    if (!result) {
        throw new Error(`${field} is required.`);
    }

    return result;
}

export function parseSeatCount(
    value: string,
    minimum = 0,
): number {
    const input = value.trim();

    if (!/^\d+$/.test(input)) {
        throw new Error(
            'Seat quantity must be a whole number.',
        );
    }

    const seats = Number(input);

    if (
        !Number.isSafeInteger(seats) ||
        seats < minimum
    ) {
        throw new Error(
            `Seat quantity must be a safe integer of at least ${minimum}.`,
        );
    }

    return seats;
}

function buildEventDetails(
    values: EventFormValues,
    original?: Event,
): Omit<CreateEventInput, 'seatsAvailable'> {
    const dateUnchanged =
        original &&
        values.eventDateTime ===
        toDateTimeLocal(original.eventDateTime);

    return {
        eventCode: required(
            values.eventCode,
            'Event code',
        ),

        name: required(
            values.name,
            'Event name',
        ),

        venue: required(
            values.venue,
            'Venue',
        ),

        category: required(
            values.category,
            'Category',
        ),

        eventDateTime: dateUnchanged
            ? original.eventDateTime
            : localDateTimeToISO(
                values.eventDateTime,
            ),

        ticketPricePaise:
            rupeesToPaise(values.ticketPrice),
    };
}

export function buildCreateEventInput(
    values: EventFormValues,
): CreateEventInput {
    return {
        ...buildEventDetails(values),

        seatsAvailable: parseSeatCount(
            values.seatsAvailable,
        ),
    };
}

export function buildUpdateEventInput(
    values: EventFormValues,
    original: Event,
): UpdateEventInput {
    const details =
        buildEventDetails(values, original);

    const input: UpdateEventInput = {};

    if (details.eventCode !== original.eventCode) {
        input.eventCode = details.eventCode;
    }

    if (details.name !== original.name) {
        input.name = details.name;
    }

    if (details.venue !== original.venue) {
        input.venue = details.venue;
    }

    if (details.category !== original.category) {
        input.category = details.category;
    }

    if (
        details.eventDateTime !==
        original.eventDateTime
    ) {
        input.eventDateTime = details.eventDateTime;
    }

    if (
        details.ticketPricePaise !==
        original.ticketPricePaise
    ) {
        input.ticketPricePaise =
            details.ticketPricePaise;
    }

    return input;
}
import type { Event } from '../types/event';
import type { BookingDetails } from '../types/booking';

import { hasEventStarted } from './datetime';

export function canBookEvent(
    event: Event,
    now: number = Date.now(),
): boolean {
    return (
        event.deletedAt === null &&
        Number.isSafeInteger(event.seatsAvailable) &&
        event.seatsAvailable > 0 &&
        !hasEventStarted(event.eventDateTime, now)
    );
}

export function canCancelBooking(
    booking: BookingDetails,
    now: number = Date.now(),
): boolean {
    return (
        booking.status === 'confirmed' &&
        !hasEventStarted(
            booking.event.eventDateTime,
            now,
        )
    );
}

export function isValidTicketQuantity(
    tickets: number,
    availableSeats: number,
): boolean {
    return (
        Number.isSafeInteger(tickets) &&
        Number.isSafeInteger(availableSeats) &&
        tickets >= 1 &&
        tickets <= availableSeats
    );
}

export function isValidSeatQuantity(
    seats: number,
): boolean {
    return (
        Number.isSafeInteger(seats) &&
        seats >= 1
    );
}

export function getBookingUnavailableReason(
    event: Event,
    now: number = Date.now(),
): string | null {
    if (event.deletedAt !== null) {
        return 'Event unavailable';
    }

    if (hasEventStarted(event.eventDateTime, now)) {
        return 'Event already started';
    }

    if (!Number.isSafeInteger(event.seatsAvailable)) {
        return 'Inventory unavailable';
    }

    if (event.seatsAvailable <= 0) {
        return 'Sold out';
    }

    return null;
}
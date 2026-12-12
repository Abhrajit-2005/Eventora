import type { Event } from '../../../types/event';

import {
    hasEventStarted,
} from '../../../utils/datetime';

import {
    canBookEvent,
} from '../../../utils/booking';

export interface AdminMetrics {
    upcomingEvents: number;
    availableSeats: bigint;
    bookableEvents: number;
    soldOutEvents: number;
}

export function getUpcomingEvents(
    events: Event[],
    now: number,
): Event[] {
    return events.filter(
        (event) =>
            event.deletedAt === null &&
            !hasEventStarted(event.eventDateTime, now),
    );
}

export function calculateAdminMetrics(
    events: Event[],
    now: number,
): AdminMetrics {
    const upcoming = getUpcomingEvents(events, now);

    return {
        upcomingEvents: upcoming.length,

        availableSeats: upcoming.reduce(
            (total, event) =>
                total + BigInt(event.seatsAvailable),
            0n,
        ),

        bookableEvents: upcoming.filter(
            (event) => canBookEvent(event, now),
        ).length,

        soldOutEvents: upcoming.filter(
            (event) => event.seatsAvailable === 0,
        ).length,
    };
}
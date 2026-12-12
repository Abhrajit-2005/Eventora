import { apiClient } from '../../../api/client';
import { ApiError } from '../../../api/api-error';

import type {
    Event,
    CreateEventInput,
    UpdateEventInput,
} from '../../../types/event';

interface EventResponse {
    event: Event;
}

function extractEvent(
    data: EventResponse,
    status: number,
    expectedId?: number,
): Event {
    const event = data?.event;

    if (
        !event ||
        !Number.isSafeInteger(event.id) ||
        event.id <= 0 ||
        (
            expectedId !== undefined &&
            event.id !== expectedId
        )
    ) {
        throw new ApiError(
            'The event operation result could not be verified.',
            status,
            'INVALID_RESPONSE',
        );
    }

    return event;
}

export const adminEventsApi = {
    async create(
        input: CreateEventInput,
    ): Promise<Event> {
        const response =
            await apiClient.post<EventResponse>(
                '/events',
                input,
            );

        return extractEvent(
            response.data,
            response.status,
        );
    },

    async update(
        id: number,
        input: UpdateEventInput,
    ): Promise<Event> {
        const response =
            await apiClient.put<EventResponse>(
                `/events/${id}`,
                input,
            );

        return extractEvent(
            response.data,
            response.status,
            id,
        );
    },

    async addSeats(
        id: number,
        seats: number,
    ): Promise<Event> {
        const response =
            await apiClient.post<EventResponse>(
                `/events/${id}/add-seats`,
                { seats },
            );

        return extractEvent(
            response.data,
            response.status,
            id,
        );
    },

    async remove(id: number): Promise<void> {
        await apiClient.delete(`/events/${id}`);
    },
};
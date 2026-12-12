import { apiClient } from '../../../api/client';
import { ApiError } from '../../../api/api-error';

import type {
    Event,
    EventSearchFilters,
} from '../../../types/event';

interface EventsResponse {
    events: Event[];
}

function extractEvents(
    data: EventsResponse,
    status: number,
): Event[] {
    if (!Array.isArray(data?.events)) {
        throw new ApiError(
            'The server returned an invalid event list.',
            status,
            'INVALID_RESPONSE',
        );
    }

    return data.events;
}

export const eventsApi = {
    async getUpcoming(
        signal?: AbortSignal,
    ): Promise<Event[]> {
        const response =
            await apiClient.get<EventsResponse>(
                '/events',
                { signal },
            );

        return extractEvents(
            response.data,
            response.status,
        );
    },

    async search(
        filters: EventSearchFilters,
        signal?: AbortSignal,
    ): Promise<Event[]> {
        const response =
            await apiClient.get<EventsResponse>(
                '/events/search',
                {
                    params: filters,
                    signal,
                },
            );

        return extractEvents(
            response.data,
            response.status,
        );
    },
};
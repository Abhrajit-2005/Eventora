import { apiClient } from '../../../api/client';
import { ApiError } from '../../../api/api-error';

import type { Event } from '../../../types/event';

interface EventsResponse {
    events: Event[];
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

        if (!Array.isArray(response.data?.events)) {
            throw new ApiError(
                'The server returned an invalid event list.',
                response.status,
                'INVALID_RESPONSE',
            );
        }

        return response.data.events;
    },
};
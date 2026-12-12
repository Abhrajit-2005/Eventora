import {
    useState,
    useEffect,
    useCallback,
} from 'react';

import { eventsApi } from '../api/events.api';

import {
    getApiErrorMessage,
} from '../../../api/api-error';

import type { Event } from '../../../types/event';

export function useEvents() {
    const [events, setEvents] = useState<Event[]>([]);

    const [isLoading, setIsLoading] = useState(true);

    const [error, setError] = useState<string | null>(null);

    const [requestId, setRequestId] = useState(0);

    const refresh = useCallback(() => {
        setIsLoading(true);
        setError(null);
        setRequestId((id) => id + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchEvents() {
            try {
                const data = await eventsApi.getUpcoming(
                    controller.signal,
                );

                if (!controller.signal.aborted) {
                    setEvents(data);
                    setError(null);
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setError(getApiErrorMessage(error));
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }

        void fetchEvents();

        return () => {
            controller.abort();
        };
    }, [requestId]);

    return {
        events,
        isLoading,
        error,
        refresh,
    };
}
import {
    useState,
    useEffect,
    useCallback,
} from 'react';

import { eventsApi } from '../api/events.api';

import {
    getApiErrorMessage,
} from '../../../api/api-error';

import type {
    Event,
    EventSearchFilters,
} from '../../../types/event';

interface EventsRequest {
    filters: EventSearchFilters;
}

interface EventsResult {
    request: EventsRequest;
    events: Event[];
    error: string | null;
}

export function useEvents() {
    const [request, setRequest] =
        useState<EventsRequest>({
            filters: {},
        });

    const [result, setResult] =
        useState<EventsResult | null>(null);

    const hasFilters =
        Object.keys(request.filters).length > 0;

    const applyFilters = useCallback(
        (filters: EventSearchFilters) => {
            setRequest({
                filters: { ...filters },
            });
        },
        [],
    );

    const refresh = useCallback(() => {
        setRequest((previous) => ({
            filters: previous.filters,
        }));
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchEvents() {
            try {
                const data =
                    Object.keys(request.filters).length > 0
                        ? await eventsApi.search(
                            request.filters,
                            controller.signal,
                        )
                        : await eventsApi.getUpcoming(
                            controller.signal,
                        );

                if (!controller.signal.aborted) {
                    setResult({
                        request,
                        events: data,
                        error: null,
                    });
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setResult({
                        request,
                        events: [],
                        error: getApiErrorMessage(error),
                    });
                }
            }
        }

        void fetchEvents();

        return () => {
            controller.abort();
        };
    }, [request]);

    const currentResult =
        result?.request === request
            ? result
            : null;

    return {
        events: currentResult?.events ?? [],
        isLoading: currentResult === null,
        error: currentResult?.error ?? null,
        filters: request.filters,
        hasFilters,
        applyFilters,
        refresh,
    };
}
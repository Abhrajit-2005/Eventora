import {
    useState,
    useEffect,
    useCallback,
} from 'react';

import { bookingsApi } from '../api/bookings.api';

import {
    getApiErrorMessage,
} from '../../../api/api-error';

import type {
    BookingDetails,
} from '../../../types/booking';

interface BookingsResult {
    requestId: number;
    bookings: BookingDetails[];
    error: string | null;
}

export function useBookings() {
    const [requestId, setRequestId] = useState(0);

    const [result, setResult] =
        useState<BookingsResult | null>(null);

    const refresh = useCallback(() => {
        setRequestId((id) => id + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchBookings() {
            try {
                const data = await bookingsApi.getMine(
                    controller.signal,
                );

                if (!controller.signal.aborted) {
                    setResult({
                        requestId,
                        bookings: data,
                        error: null,
                    });
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    setResult({
                        requestId,
                        bookings: [],
                        error: getApiErrorMessage(error),
                    });
                }
            }
        }

        void fetchBookings();

        return () => {
            controller.abort();
        };
    }, [requestId]);

    const currentResult =
        result?.requestId === requestId
            ? result
            : null;

    return {
        bookings: currentResult?.bookings ?? [],
        isLoading: currentResult === null,
        error: currentResult?.error ?? null,
        refresh,
    };
}
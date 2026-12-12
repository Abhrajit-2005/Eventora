import { apiClient } from '../../../api/client';
import { ApiError } from '../../../api/api-error';

import type {
    Booking,
    BookingDetails,
    CreateBookingInput,
} from '../../../types/booking';

interface BookingResponse {
    booking: Booking;
}

interface BookingHistoryResponse {
    bookings: BookingDetails[];
}

export const bookingsApi = {
    async create(
        eventId: number,
        input: CreateBookingInput,
    ): Promise<Booking> {
        const response =
            await apiClient.post<BookingResponse>(
                `/events/${eventId}/book`,
                {
                    tickets: input.tickets,
                },
            );

        const booking = response.data?.booking;

        if (
            !booking ||
            !Number.isSafeInteger(booking.id) ||
            booking.eventId !== eventId ||
            booking.tickets !== input.tickets ||
            booking.status !== 'confirmed' ||
            !Number.isSafeInteger(booking.totalPricePaise) ||
            booking.totalPricePaise < 0
        ) {
            throw new ApiError(
                'The booking response could not be verified. Check My Bookings before retrying.',
                response.status,
                'INVALID_RESPONSE',
            );
        }

        return booking;
    },

    async getMine(
        signal?: AbortSignal,
    ): Promise<BookingDetails[]> {
        const response =
            await apiClient.get<BookingHistoryResponse>(
                '/bookings/me',
                { signal },
            );

        if (!Array.isArray(response.data?.bookings)) {
            throw new ApiError(
                'The server returned an invalid booking history.',
                response.status,
                'INVALID_RESPONSE',
            );
        }

        return response.data.bookings;
    },

    async cancel(
        bookingId: number,
    ): Promise<Booking> {
        const response =
            await apiClient.post<BookingResponse>(
                `/bookings/${bookingId}/cancel`,
            );

        const booking = response.data?.booking;

        if (
            !booking ||
            booking.id !== bookingId ||
            booking.status !== 'cancelled'
        ) {
            throw new ApiError(
                'The cancellation result could not be verified. Refresh your booking history.',
                response.status,
                'INVALID_RESPONSE',
            );
        }

        return booking;
    },
};
import { apiClient } from '../../../api/client';
import { ApiError } from '../../../api/api-error';

import type {
    Booking,
    CreateBookingInput,
} from '../../../types/booking';

interface BookingResponse {
    booking: Booking;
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
};
import type {
    Booking,
} from '../models/booking.model.js';

import type {
    EventRepository,
} from '../interfaces/event.repository.js';

import type {
    BookingRepository,
} from '../interfaces/booking.repository.js';

import type {
    TransactionManager,
} from '../interfaces/transaction-manager.js';

import { AppError } from '../errors/app.error.js';

import type {
    HistoricalEventRepository,
} from '../interfaces/historical-event.repository.js';

import type {
    Booking,
    BookingDetails,
} from '../models/booking.model.js';

import type {
    BookingHistoryRepository,
} from '../interfaces/booking-history.repository.js';

export class BookingService {
    constructor(
        private readonly eventRepository: Pick<
            EventRepository,
            'findById' | 'decreaseAvailableSeats'
        > & HistoricalEventRepository,

        private readonly bookingRepository: Pick<
            BookingRepository,
            'create' | 'findById' | 'cancel'
        > & BookingHistoryRepository,

        private readonly transactionManager: TransactionManager,

        private readonly clock: () => Date = () => new Date(),
    ) { }

    book(
        userId: number,
        eventId: number,
        tickets: number
    ): Booking {
        if (!Number.isSafeInteger(tickets) || tickets <= 0) {
            throw new AppError(
                400,
                'INVALID_TICKET_COUNT',
                'Ticket count must be a positive safe integer'
            );
        }

        return this.transactionManager.run(() => {
            const event =
                this.eventRepository.findById(eventId);

            if (!event || event.deletedAt != null) {
                throw new AppError(
                    404,
                    'EVENT_NOT_FOUND',
                    'Event not found'
                );
            }

            const now = this.clock();

            if (
                new Date(event.eventDateTime).getTime()
                <= now.getTime()
            ) {
                throw new AppError(
                    409,
                    'EVENT_ALREADY_STARTED',
                    'Cannot book tickets for an event that has already started'
                );
            }

            if (tickets > event.seatsAvailable) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_SEATS',
                    'Not enough seats available'
                );
            }

            const totalPricePaise =
                event.ticketPricePaise * tickets;

            if (
                !Number.isSafeInteger(event.ticketPricePaise) ||
                event.ticketPricePaise < 0 ||
                !Number.isSafeInteger(totalPricePaise)
            ) {
                throw new AppError(
                    400,
                    'BOOKING_TOTAL_OVERFLOW',
                    'Total booking price exceeds the supported range'
                );
            }

            const deducted =
                this.eventRepository.decreaseAvailableSeats(
                    eventId,
                    tickets
                );

            if (!deducted) {
                throw new AppError(
                    409,
                    'INSUFFICIENT_SEATS',
                    'Not enough seats available'
                );
            }

            return this.bookingRepository.create({
                userId,
                eventId,
                tickets,
                totalPricePaise,
                bookedAt: now.toISOString(),
            });
        });
    }

    cancel(
        userId: number,
        bookingId: number
    ): Booking {
        return this.transactionManager.run(() => {
            const booking =
                this.bookingRepository.findById(bookingId);

            if (!booking) {
                throw new AppError(
                    404,
                    'BOOKING_NOT_FOUND',
                    'Booking not found'
                );
            }

            if (booking.userId !== userId) {
                throw new AppError(
                    403,
                    'BOOKING_ACCESS_DENIED',
                    'You can only cancel your own bookings'
                );
            }

            if (booking.status !== 'confirmed') {
                throw new AppError(
                    409,
                    'BOOKING_ALREADY_CANCELLED',
                    'Booking has already been cancelled'
                );
            }

            const event =
                this.eventRepository.findByIdIncludingDeleted(
                    booking.eventId
                );

            if (!event) {
                throw new AppError(
                    500,
                    'BOOKING_EVENT_MISSING',
                    'The event associated with this booking was not found'
                );
            }

            const now = this.clock();

            if (
                new Date(event.eventDateTime).getTime()
                <= now.getTime()
            ) {
                throw new AppError(
                    409,
                    'EVENT_ALREADY_STARTED',
                    'Cannot cancel a booking after the event has started'
                );
            }

            const cancelled =
                this.bookingRepository.cancel(bookingId);

            if (!cancelled) {
                throw new AppError(
                    409,
                    'BOOKING_ALREADY_CANCELLED',
                    'Booking has already been cancelled'
                );
            }

            const restored =
                this.eventRepository.restoreSeatsForCancellation(
                    booking.eventId,
                    booking.tickets
                );

            if (!restored) {
                throw new AppError(
                    409,
                    'SEAT_RESTORATION_FAILED',
                    'Unable to restore seats for this booking'
                );
            }

            return {
                ...booking,
                status: 'cancelled',
            };
        });
    }

    getMyBookings(_userId: number): BookingDetails[] {
        throw new Error('Not implemented');
    }
}

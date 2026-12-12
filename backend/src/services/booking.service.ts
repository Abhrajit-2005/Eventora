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

export class BookingService {
    constructor(
        private readonly eventRepository: Pick<
            EventRepository,
            'findById' | 'decreaseAvailableSeats'
        > & HistoricalEventRepository,

        private readonly bookingRepository: Pick<
            BookingRepository,
            'create' | 'findById' | 'cancel'
        >,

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
        _userId: number,
        _bookingId: number
    ): Booking {
        throw new Error('Not implemented');
    }
}

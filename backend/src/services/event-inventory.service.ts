import type { Event } from '../models/event.model.js';

import type {
    EventRepository,
} from '../interfaces/event.repository.js';

import type {
    TransactionManager,
} from '../interfaces/transaction-manager.js';

import { AppError } from '../errors/app.error.js';

export class EventInventoryService {
    constructor(
        private readonly eventRepository: Pick<
            EventRepository,
            'findById' | 'increaseAvailableSeats'
        >,

        private readonly transactionManager: TransactionManager,
    ) { }

    addSeats(
        eventId: number,
        seats: number
    ): Event {
        if (!Number.isSafeInteger(seats) || seats <= 0) {
            throw new AppError(
                400,
                'INVALID_SEAT_COUNT',
                'Seat count must be a positive safe integer'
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

            if (
                !Number.isSafeInteger(event.seatsAvailable) ||
                event.seatsAvailable < 0 ||
                seats > Number.MAX_SAFE_INTEGER - event.seatsAvailable
            ) {
                throw new AppError(
                    409,
                    'SEAT_COUNT_OVERFLOW',
                    'Available seats would exceed the supported range'
                );
            }

            const increased =
                this.eventRepository.increaseAvailableSeats(
                    eventId,
                    seats
                );

            if (!increased) {
                throw new AppError(
                    409,
                    'SEAT_INCREMENT_FAILED',
                    'Unable to increase available seats'
                );
            }

            return {
                ...event,
                seatsAvailable: event.seatsAvailable + seats,
            };
        });
    }
}

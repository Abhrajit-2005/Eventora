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

export class BookingService {
    constructor(
        _eventRepository: Pick<
            EventRepository,
            'findById' | 'decreaseAvailableSeats'
        >,
        _bookingRepository: Pick<
            BookingRepository,
            'create'
        >,
        _transactionManager: TransactionManager,
        _clock: () => Date = () => new Date(),
    ) { }

    book(
        _userId: number,
        _eventId: number,
        _tickets: number
    ): Booking {
        throw new Error('Not implemented');
    }
}
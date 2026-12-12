import type { Event } from '../models/event.model.js';

import type {
    EventRepository,
} from '../interfaces/event.repository.js';

import type {
    TransactionManager,
} from '../interfaces/transaction-manager.js';

export class EventInventoryService {
    constructor(
        _eventRepository: Pick<
            EventRepository,
            'findById' | 'increaseAvailableSeats'
        >,

        _transactionManager: TransactionManager,
    ) { }

    addSeats(
        _eventId: number,
        _seats: number
    ): Event {
        throw new Error('Not implemented');
    }
}
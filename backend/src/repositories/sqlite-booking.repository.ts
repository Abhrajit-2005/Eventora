import type { DatabaseSync } from 'node:sqlite';

import type {
    Booking,
    CreateBookingInput,
} from '../models/booking.model.js';

import type {
    BookingRepository,
} from '../interfaces/booking.repository.js';

export class SqliteBookingRepository
    implements BookingRepository {

    constructor(_database: DatabaseSync) { }

    create(_input: CreateBookingInput): Booking {
        throw new Error('Not implemented');
    }

    findById(_id: number): Booking | null {
        throw new Error('Not implemented');
    }

    findByUserId(_userId: number): Booking[] {
        throw new Error('Not implemented');
    }

    cancel(_id: number): boolean {
        throw new Error('Not implemented');
    }
}
import type { RequestHandler } from 'express';

import type {
    BookingService,
} from '../services/booking.service.js';

export class BookingController {
    constructor(
        _bookingService: Pick<
            BookingService,
            'book' | 'cancel' | 'getMyBookings'
        >,
    ) { }

    book: RequestHandler = (_req, _res, _next) => {
        throw new Error('Not implemented');
    };

    cancel: RequestHandler = (_req, _res, _next) => {
        throw new Error('Not implemented');
    };

    getMyBookings: RequestHandler = (_req, _res, _next) => {
        throw new Error('Not implemented');
    };
}
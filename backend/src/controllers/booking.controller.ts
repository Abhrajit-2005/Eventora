import type { RequestHandler } from 'express';

import type {
    BookingService,
} from '../services/booking.service.js';

import type {
    BookTicketsInput,
    BookingIdParams,
} from '../validators/booking.validator.js';

import { AppError } from '../errors/app.error.js';

export class BookingController {
    constructor(
        private readonly bookingService: Pick<
            BookingService,
            'book' | 'cancel' | 'getMyBookings'
        >,
    ) { }

    book: RequestHandler = (req, res, next) => {
        try {
            if (!req.auth) {
                throw new AppError(
                    401,
                    'UNAUTHENTICATED',
                    'Authentication required'
                );
            }

            const userId = req.auth.userId;

            const { id: eventId } =
                res.locals.validatedParams as BookingIdParams;

            const { tickets } =
                req.body as BookTicketsInput;

            const booking = this.bookingService.book(
                userId,
                eventId,
                tickets,
            );

            res.status(201).json({ booking });
        } catch (error) {
            next(error);
        }
    };

    cancel: RequestHandler = (req, res, next) => {
        try {
            if (!req.auth) {
                throw new AppError(
                    401,
                    'UNAUTHENTICATED',
                    'Authentication required'
                );
            }

            const userId = req.auth.userId;

            const { id: bookingId } =
                res.locals.validatedParams as BookingIdParams;

            const booking = this.bookingService.cancel(
                userId,
                bookingId,
            );

            res.status(200).json({ booking });
        } catch (error) {
            next(error);
        }
    };

    getMyBookings: RequestHandler = (req, res, next) => {
        try {
            if (!req.auth) {
                throw new AppError(
                    401,
                    'UNAUTHENTICATED',
                    'Authentication required'
                );
            }

            const bookings =
                this.bookingService.getMyBookings(
                    req.auth.userId
                );

            res.status(200).json({ bookings });
        } catch (error) {
            next(error);
        }
    };
}

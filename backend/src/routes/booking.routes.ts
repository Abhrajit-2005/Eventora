import { Router } from 'express';

import type {
    BookingController,
} from '../controllers/booking.controller.js';

import type {
    EventInventoryController,
} from '../controllers/event-inventory.controller.js';

import type {
    TokenService,
} from '../interfaces/token-service.js';

import {
    authenticate,
} from '../middlewares/auth.middleware.js';

import {
    requireRole,
} from '../middlewares/authorization.middleware.js';

import {
    validateBody,
    validateParams,
} from '../middlewares/validation.middleware.js';

import {
    eventIdParamsSchema,
} from '../validators/event.validator.js';

import {
    bookTicketsSchema,
    addSeatsSchema,
    bookingIdParamsSchema,
} from '../validators/booking.validator.js';

export function createBookingRouter(
    bookingController: BookingController,
    inventoryController: EventInventoryController,
    tokenService: TokenService,
): Router {
    const router = Router();

    router.post(
        '/events/:id/book',
        authenticate(tokenService),
        validateParams(eventIdParamsSchema),
        validateBody(bookTicketsSchema),
        bookingController.book,
    );

    router.post(
        '/events/:id/add-seats',
        authenticate(tokenService),
        requireRole('admin'),
        validateParams(eventIdParamsSchema),
        validateBody(addSeatsSchema),
        inventoryController.addSeats,
    );

    router.get(
        '/bookings/me',
        authenticate(tokenService),
        bookingController.getMyBookings,
    );

    router.post(
        '/bookings/:id/cancel',
        authenticate(tokenService),
        validateParams(bookingIdParamsSchema),
        bookingController.cancel,
    );

    return router;
}

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import express from 'express';
import request from 'supertest';

import type { Express } from 'express';

import {
    createBookingRouter,
} from '../../../src/routes/booking.routes.js';

import {
    BookingController,
} from '../../../src/controllers/booking.controller.js';

import {
    EventInventoryController,
} from '../../../src/controllers/event-inventory.controller.js';

import type {
    BookingService,
} from '../../../src/services/booking.service.js';

import type {
    EventInventoryService,
} from '../../../src/services/event-inventory.service.js';

import type {
    TokenService,
} from '../../../src/interfaces/token-service.js';

import type {
    Booking,
    BookingDetails,
} from '../../../src/models/booking.model.js';

import type {
    Event,
} from '../../../src/models/event.model.js';

import { AppError } from '../../../src/errors/app.error.js';

import {
    errorHandler,
    notFoundHandler,
} from '../../../src/middlewares/error.middleware.js';

describe('Booking routes', () => {
    const customerId = 2;
    const adminId = 1;
    const eventId = 10;
    const bookingId = 100;

    const customerToken = 'customer-token';
    const adminToken = 'admin-token';

    const event: Event = {
        id: eventId,
        eventCode: 'EVT-001',
        name: 'Music Concert',
        venue: 'City Auditorium',
        category: 'concert',
        eventDateTime: '2030-06-01T18:00:00.000Z',
        ticketPricePaise: 50000,
        seatsAvailable: 150,
        createdAt: '2029-12-01T10:00:00.000Z',
        deletedAt: null,
    };

    const booking: Booking = {
        id: bookingId,
        userId: customerId,
        eventId,
        tickets: 2,
        totalPricePaise: 100000,
        bookedAt: '2030-01-01T10:00:00.000Z',
        status: 'confirmed',
    };

    const bookingDetails: BookingDetails = {
        ...booking,

        event: {
            id: eventId,
            eventCode: event.eventCode,
            name: event.name,
            venue: event.venue,
            category: event.category,
            eventDateTime: event.eventDateTime,
            deletedAt: event.deletedAt,
        },
    };

    const bookingService = {
        book: vi.fn<BookingService['book']>(),

        cancel: vi.fn<BookingService['cancel']>(),

        getMyBookings:
            vi.fn<BookingService['getMyBookings']>(),
    };

    const inventoryService = {
        addSeats:
            vi.fn<EventInventoryService['addSeats']>(),
    };

    const tokenService = {
        sign: vi.fn<TokenService['sign']>(),

        verify: vi.fn<TokenService['verify']>(),
    };

    let app: Express;

    const endpoints = [
        {
            method: 'post',
            path: '/api/events/10/book',
            body: { tickets: 2 },
        },
        {
            method: 'post',
            path: '/api/events/10/add-seats',
            body: { seats: 50 },
        },
        {
            method: 'get',
            path: '/api/bookings/me',
            body: undefined,
        },
        {
            method: 'post',
            path: '/api/bookings/100/cancel',
            body: undefined,
        },
    ] as const;

    function expectNoServiceCalls(): void {
        expect(bookingService.book)
            .not.toHaveBeenCalled();

        expect(bookingService.cancel)
            .not.toHaveBeenCalled();

        expect(bookingService.getMyBookings)
            .not.toHaveBeenCalled();

        expect(inventoryService.addSeats)
            .not.toHaveBeenCalled();
    }

    beforeEach(() => {
        vi.resetAllMocks();

        tokenService.verify.mockImplementation(token => {
            if (token === customerToken) {
                return {
                    userId: customerId,
                    role: 'customer',
                };
            }

            if (token === adminToken) {
                return {
                    userId: adminId,
                    role: 'admin',
                };
            }

            return null;
        });

        bookingService.book.mockReturnValue(booking);

        bookingService.cancel.mockReturnValue({
            ...booking,
            status: 'cancelled',
        });

        bookingService.getMyBookings.mockReturnValue([
            bookingDetails,
        ]);

        inventoryService.addSeats.mockReturnValue(event);

        const bookingController =
            new BookingController(bookingService);

        const inventoryController =
            new EventInventoryController(inventoryService);

        app = express();

        app.use(express.json());

        app.use(
            '/api',
            createBookingRouter(
                bookingController,
                inventoryController,
                tokenService,
            ),
        );

        app.use(notFoundHandler);
        app.use(errorHandler);
    });

    describe('Authentication', () => {
        it.each(endpoints)(
            'should reject unauthenticated $method $path requests',
            async ({ method, path, body }) => {
                const req = request(app)[method](path);

                if (body !== undefined) {
                    req.send(body);
                }

                await req.expect(401);

                expectNoServiceCalls();
            },
        );

        it.each(endpoints)(
            'should reject invalid tokens for $method $path',
            async ({ method, path, body }) => {
                const req = request(app)[method](path)
                    .set(
                        'Authorization',
                        'Bearer invalid-token',
                    );

                if (body !== undefined) {
                    req.send(body);
                }

                await req.expect(401);

                expectNoServiceCalls();
            },
        );
    });

    describe('POST /api/events/:id/book', () => {
        it('should allow an authenticated customer to book tickets', async () => {
            const response = await request(app)
                .post('/api/events/10/book')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send({ tickets: 2 })
                .expect(201);

            expect(response.body).toEqual({
                booking,
            });

            expect(bookingService.book)
                .toHaveBeenCalledExactlyOnceWith(
                    customerId,
                    eventId,
                    2,
                );
        });

        it('should allow an authenticated administrator to book tickets', async () => {
            bookingService.book.mockReturnValue({
                ...booking,
                userId: adminId,
            });

            const response = await request(app)
                .post('/api/events/10/book')
                .set(
                    'Authorization',
                    `Bearer ${adminToken}`,
                )
                .send({ tickets: 2 })
                .expect(201);

            expect(response.body.booking.userId)
                .toBe(adminId);

            expect(bookingService.book)
                .toHaveBeenCalledExactlyOnceWith(
                    adminId,
                    eventId,
                    2,
                );
        });

        it.each([
            { body: { tickets: 0 } },
            { body: { tickets: '2' } },
            { body: {} },
            {
                body: {
                    tickets: 2,
                    userId: 999,
                    totalPricePaise: 1,
                },
            },
        ])('should reject invalid booking body: $body', async ({ body }) => {
            await request(app)
                .post('/api/events/10/book')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send(body)
                .expect(400);

            expectNoServiceCalls();
        });

        it('should reject an invalid event ID', async () => {
            await request(app)
                .post('/api/events/abc/book')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send({ tickets: 2 })
                .expect(400);

            expectNoServiceCalls();
        });

        it('should return a conflict when insufficient seats are available', async () => {
            bookingService.book.mockImplementation(() => {
                throw new AppError(
                    409,
                    'INSUFFICIENT_SEATS',
                    'Not enough seats available',
                );
            });

            await request(app)
                .post('/api/events/10/book')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send({ tickets: 2 })
                .expect(409);

            expect(bookingService.book)
                .toHaveBeenCalledTimes(1);
        });
    });

    describe('POST /api/events/:id/add-seats', () => {
        it('should allow an administrator to increase inventory', async () => {
            const response = await request(app)
                .post('/api/events/10/add-seats')
                .set(
                    'Authorization',
                    `Bearer ${adminToken}`,
                )
                .send({ seats: 50 })
                .expect(200);

            expect(response.body).toEqual({
                event,
            });

            expect(inventoryService.addSeats)
                .toHaveBeenCalledExactlyOnceWith(
                    eventId,
                    50,
                );
        });

        it('should reject an authenticated customer', async () => {
            await request(app)
                .post('/api/events/10/add-seats')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send({ seats: 50 })
                .expect(403);

            expectNoServiceCalls();
        });

        it('should enforce administrator authorization before body validation', async () => {
            await request(app)
                .post('/api/events/10/add-seats')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .send({
                    seats: -10,
                    role: 'admin',
                })
                .expect(403);

            expectNoServiceCalls();
        });

        it.each([
            { body: { seats: 0 } },
            { body: { seats: '50' } },
            { body: {} },
            {
                body: {
                    seats: 50,
                    seatsAvailable: 999,
                },
            },
        ])('should reject invalid inventory body: $body', async ({ body }) => {
            await request(app)
                .post('/api/events/10/add-seats')
                .set(
                    'Authorization',
                    `Bearer ${adminToken}`,
                )
                .send(body)
                .expect(400);

            expectNoServiceCalls();
        });

        it('should reject an invalid event ID', async () => {
            await request(app)
                .post('/api/events/1.5/add-seats')
                .set(
                    'Authorization',
                    `Bearer ${adminToken}`,
                )
                .send({ seats: 50 })
                .expect(400);

            expectNoServiceCalls();
        });
    });

    describe('GET /api/bookings/me', () => {
        it('should return booking history for the authenticated user', async () => {
            const response = await request(app)
                .get('/api/bookings/me')
                .query({ userId: 999 })
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .expect(200);

            expect(response.body).toEqual({
                bookings: [bookingDetails],
            });

            expect(bookingService.getMyBookings)
                .toHaveBeenCalledExactlyOnceWith(
                    customerId,
                );
        });
    });

    describe('POST /api/bookings/:id/cancel', () => {
        it('should cancel a booking using the authenticated user ID', async () => {
            const response = await request(app)
                .post('/api/bookings/100/cancel')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .expect(200);

            expect(response.body).toEqual({
                booking: {
                    ...booking,
                    status: 'cancelled',
                },
            });

            expect(bookingService.cancel)
                .toHaveBeenCalledExactlyOnceWith(
                    customerId,
                    bookingId,
                );
        });

        it('should reject an invalid booking ID', async () => {
            await request(app)
                .post('/api/bookings/0/cancel')
                .set(
                    'Authorization',
                    `Bearer ${customerToken}`,
                )
                .expect(400);

            expectNoServiceCalls();
        });

        it('should not grant administrators a cancellation ownership bypass', async () => {
            bookingService.cancel.mockImplementation(() => {
                throw new AppError(
                    403,
                    'BOOKING_ACCESS_DENIED',
                    'You can only cancel your own bookings',
                );
            });

            await request(app)
                .post('/api/bookings/100/cancel')
                .set(
                    'Authorization',
                    `Bearer ${adminToken}`,
                )
                .expect(403);

            expect(bookingService.cancel)
                .toHaveBeenCalledExactlyOnceWith(
                    adminId,
                    bookingId,
                );
        });
    });
});

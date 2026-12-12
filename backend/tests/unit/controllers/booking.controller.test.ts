import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    Request,
    Response,
} from 'express';

import {
    BookingController,
} from '../../../src/controllers/booking.controller.js';

import { BookingService } from '../../../src/services/booking.service.js';

import { AppError } from '../../../src/errors/app.error.js';

import type {
    Booking,
    BookingDetails,
} from '../../../src/models/booking.model.js';

describe('BookingController', () => {
    const userId = 1;
    const eventId = 10;
    const bookingId = 100;

    const booking: Booking = {
        id: bookingId,
        userId,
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
            eventCode: 'EVT-001',
            name: 'Music Concert',
            venue: 'City Auditorium',
            category: 'concert',
            eventDateTime: '2030-06-01T18:00:00.000Z',
            deletedAt: null,
        },
    };

    const service = {
        book: vi.fn<BookingService['book']>(),

        cancel: vi.fn<BookingService['cancel']>(),

        getMyBookings:
            vi.fn<BookingService['getMyBookings']>(),
    };

    const status = vi.fn();
    const json = vi.fn();
    const next = vi.fn();

    let request: Request;
    let response: Response;
    let controller: BookingController;

    beforeEach(() => {
        vi.resetAllMocks();

        request = {
            auth: {
                userId,
                role: 'customer',
            },

            params: {
                id: String(eventId),
            },

            body: {
                tickets: 2,
            },
        } as unknown as Request;

        response = {
            status,
            json,

            locals: {
                validatedParams: {
                    id: eventId,
                },
            },
        } as unknown as Response;

        status.mockReturnValue(response);
        json.mockReturnValue(response);

        service.book.mockReturnValue(booking);

        service.cancel.mockReturnValue({
            ...booking,
            status: 'cancelled',
        });

        service.getMyBookings.mockReturnValue([
            bookingDetails,
        ]);

        controller = new BookingController(service);
    });

    function expectNoResponse(): void {
        expect(status).not.toHaveBeenCalled();
        expect(json).not.toHaveBeenCalled();
    }

    function expectUnauthorized(): void {
        expect(next).toHaveBeenCalledTimes(1);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode: 401,
            }),
        );

        expectNoResponse();
    }

    describe('book', () => {
        it('should return 201 with the confirmed booking', () => {
            controller.book(request, response, next);

            expect(service.book)
                .toHaveBeenCalledExactlyOnceWith(
                    userId,
                    eventId,
                    2,
                );

            expect(status).toHaveBeenCalledWith(201);

            expect(json).toHaveBeenCalledWith({
                booking,
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should derive the booking owner exclusively from authentication', () => {
            request.body = {
                tickets: 2,
                userId: 999,
            };

            controller.book(request, response, next);

            expect(service.book)
                .toHaveBeenCalledExactlyOnceWith(
                    userId,
                    eventId,
                    2,
                );
        });

        it('should use the validated event ID', () => {
            request.params.id = '999';

            response.locals.validatedParams = {
                id: eventId,
            };

            controller.book(request, response, next);

            expect(service.book)
                .toHaveBeenCalledExactlyOnceWith(
                    userId,
                    eventId,
                    2,
                );
        });

        it('should forward booking service errors', () => {
            const error = new AppError(
                409,
                'INSUFFICIENT_SEATS',
                'Not enough seats available',
            );

            service.book.mockImplementation(() => {
                throw error;
            });

            controller.book(request, response, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expectNoResponse();
        });

        it('should reject booking without an authenticated identity', () => {
            delete (request as typeof request & { auth?: unknown }).auth;

            controller.book(request, response, next);

            expectUnauthorized();

            expect(service.book).not.toHaveBeenCalled();
        });
    });

    describe('cancel', () => {
        beforeEach(() => {
            request.params.id = String(bookingId);

            response.locals.validatedParams = {
                id: bookingId,
            };

            request.body = {};
        });

        it('should return 200 with the cancelled booking', () => {
            controller.cancel(request, response, next);

            expect(service.cancel)
                .toHaveBeenCalledExactlyOnceWith(
                    userId,
                    bookingId,
                );

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                booking: {
                    ...booking,
                    status: 'cancelled',
                },
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should forward cancellation service errors', () => {
            const error = new AppError(
                403,
                'BOOKING_ACCESS_DENIED',
                'You can only cancel your own bookings',
            );

            service.cancel.mockImplementation(() => {
                throw error;
            });

            controller.cancel(request, response, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expectNoResponse();
        });

        it('should reject cancellation without an authenticated identity', () => {
            delete (request as Request & { auth?: unknown }).auth;

            controller.cancel(request, response, next);

            expectUnauthorized();

            expect(service.cancel).not.toHaveBeenCalled();
        });
    });

    describe('getMyBookings', () => {
        it('should return 200 with the authenticated user booking history', () => {
            controller.getMyBookings(
                request,
                response,
                next,
            );

            expect(service.getMyBookings)
                .toHaveBeenCalledExactlyOnceWith(userId);

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                bookings: [bookingDetails],
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should return an empty bookings array', () => {
            service.getMyBookings.mockReturnValue([]);

            controller.getMyBookings(
                request,
                response,
                next,
            );

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                bookings: [],
            });
        });

        it('should forward booking history service errors', () => {
            const error = new Error(
                'Database unavailable'
            );

            service.getMyBookings.mockImplementation(() => {
                throw error;
            });

            controller.getMyBookings(
                request,
                response,
                next,
            );

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expectNoResponse();
        });

        it('should reject history retrieval without an authenticated identity', () => {
            delete (request as Request & { auth?: unknown }).auth;

            controller.getMyBookings(
                request,
                response,
                next,
            );

            expectUnauthorized();

            expect(
                service.getMyBookings
            ).not.toHaveBeenCalled();
        });
    });
});

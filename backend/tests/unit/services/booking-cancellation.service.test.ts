import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { BookingService } from '../../../src/services/booking.service.js';

import { AppError } from '../../../src/errors/app.error.js';

import type { Booking } from '../../../src/models/booking.model.js';

import type { Event } from '../../../src/models/event.model.js';

import type {
    EventRepository,
} from '../../../src/interfaces/event.repository.js';

import type {
    HistoricalEventRepository,
} from '../../../src/interfaces/historical-event.repository.js';

import type {
    BookingRepository,
} from '../../../src/interfaces/booking.repository.js';

import type {
    TransactionManager,
} from '../../../src/interfaces/transaction-manager.js';

import type {
    BookingHistoryRepository,
} from '../../../src/interfaces/booking-history.repository.js';

describe('BookingService - cancellation', () => {
    const now = '2030-01-01T10:00:00.000Z';

    const userId = 1;
    const bookingId = 100;
    const eventId = 10;

    const booking: Booking = {
        id: bookingId,
        userId,
        eventId,
        tickets: 3,
        totalPricePaise: 150000,
        bookedAt: '2029-12-15T10:00:00.000Z',
        status: 'confirmed',
    };

    const event: Event = {
        id: eventId,
        eventCode: 'EVT-001',
        name: 'Music Concert',
        venue: 'City Auditorium',
        category: 'concert',
        eventDateTime: '2030-06-01T18:00:00.000Z',
        ticketPricePaise: 80000,
        seatsAvailable: 7,
        createdAt: '2029-12-01T10:00:00.000Z',
        deletedAt: null,
    };

    const eventRepository = {
        findById:
            vi.fn<EventRepository['findById']>(),

        decreaseAvailableSeats:
            vi.fn<EventRepository['decreaseAvailableSeats']>(),

        findByIdIncludingDeleted:
            vi.fn<
                HistoricalEventRepository['findByIdIncludingDeleted']
            >(),

        restoreSeatsForCancellation:
            vi.fn<
                HistoricalEventRepository['restoreSeatsForCancellation']
            >(),
    };

    const bookingRepository = {
        create:
            vi.fn<BookingRepository['create']>(),

        findById:
            vi.fn<BookingRepository['findById']>(),

        cancel:
            vi.fn<BookingRepository['cancel']>(),

        findDetailsByUserId:
            vi.fn<
                BookingHistoryRepository['findDetailsByUserId']
            >(),
    };

    const transactionRun = vi.fn();

    let inTransaction = false;

    const transactionManager: TransactionManager = {
        run<T>(operation: () => T): T {
            transactionRun();

            inTransaction = true;

            try {
                return operation();
            } finally {
                inTransaction = false;
            }
        },
    };

    let service: BookingService;

    function expectAppError(
        operation: () => unknown,
        statusCode: number,
        code: string
    ): void {
        let caughtError: unknown;

        try {
            operation();
        } catch (error) {
            caughtError = error;
        }

        expect(caughtError).toBeInstanceOf(AppError);

        expect(caughtError).toMatchObject({
            statusCode,
            code,
        });
    }

    function expectNoWrites(): void {
        expect(
            bookingRepository.cancel
        ).not.toHaveBeenCalled();

        expect(
            eventRepository.restoreSeatsForCancellation
        ).not.toHaveBeenCalled();
    }

    beforeEach(() => {
        vi.resetAllMocks();

        inTransaction = false;

        bookingRepository.findById
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return { ...booking };
            });

        eventRepository.findByIdIncludingDeleted
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return { ...event };
            });

        bookingRepository.cancel
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return true;
            });

        eventRepository.restoreSeatsForCancellation
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return true;
            });

        service = new BookingService(
            eventRepository,
            bookingRepository,
            transactionManager,
            () => new Date(now),
        );
    });

    it('should successfully cancel a confirmed booking', () => {
        const result = service.cancel(userId, bookingId);

        expect(result).toEqual({
            ...booking,
            status: 'cancelled',
        });

        expect(transactionRun).toHaveBeenCalledTimes(1);

        expect(
            bookingRepository.findById
        ).toHaveBeenCalledWith(bookingId);

        expect(
            eventRepository.findByIdIncludingDeleted
        ).toHaveBeenCalledWith(eventId);

        expect(
            bookingRepository.cancel
        ).toHaveBeenCalledExactlyOnceWith(bookingId);

        expect(
            eventRepository.restoreSeatsForCancellation
        ).toHaveBeenCalledExactlyOnceWith(
            eventId,
            booking.tickets,
        );
    });

    it('should reject cancellation of a nonexistent booking', () => {
        bookingRepository.findById.mockReturnValue(null);

        expectAppError(
            () => service.cancel(userId, bookingId),
            404,
            'BOOKING_NOT_FOUND',
        );

        expectNoWrites();
    });

    it('should reject cancellation by another user', () => {
        expectAppError(
            () => service.cancel(2, bookingId),
            403,
            'BOOKING_ACCESS_DENIED',
        );

        expectNoWrites();
    });

    it('should reject cancellation of an already cancelled booking', () => {
        bookingRepository.findById.mockReturnValue({
            ...booking,
            status: 'cancelled',
        });

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'BOOKING_ALREADY_CANCELLED',
        );

        expectNoWrites();
    });

    it('should reject cancellation when the referenced event is missing', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue(null);

        expectAppError(
            () => service.cancel(userId, bookingId),
            500,
            'BOOKING_EVENT_MISSING',
        );

        expectNoWrites();
    });

    it('should reject cancellation after the event has started', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue({
                ...event,
                eventDateTime: '2029-12-31T18:00:00.000Z',
            });

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'EVENT_ALREADY_STARTED',
        );

        expectNoWrites();
    });

    it('should reject cancellation at the exact event start time', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue({
                ...event,
                eventDateTime: now,
            });

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'EVENT_ALREADY_STARTED',
        );

        expectNoWrites();
    });

    it('should allow cancellation immediately before the event starts', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue({
                ...event,
                eventDateTime: '2030-01-01T10:00:00.001Z',
            });

        const result = service.cancel(userId, bookingId);

        expect(result.status).toBe('cancelled');
    });

    it('should allow cancellation for a soft-deleted future event', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue({
                ...event,
                deletedAt: '2029-12-20T10:00:00.000Z',
            });

        const result = service.cancel(userId, bookingId);

        expect(result.status).toBe('cancelled');

        expect(
            eventRepository.restoreSeatsForCancellation
        ).toHaveBeenCalledWith(eventId, 3);

        expect(
            eventRepository.findById
        ).not.toHaveBeenCalled();
    });

    it('should reject cancellation for a soft-deleted past event', () => {
        eventRepository.findByIdIncludingDeleted
            .mockReturnValue({
                ...event,
                deletedAt: '2029-12-20T10:00:00.000Z',
                eventDateTime: '2029-12-31T18:00:00.000Z',
            });

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'EVENT_ALREADY_STARTED',
        );

        expectNoWrites();
    });

    it('should not restore seats when guarded cancellation fails', () => {
        bookingRepository.cancel.mockReturnValue(false);

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'BOOKING_ALREADY_CANCELLED',
        );

        expect(
            eventRepository.restoreSeatsForCancellation
        ).not.toHaveBeenCalled();
    });

    it('should throw when seat restoration fails', () => {
        eventRepository.restoreSeatsForCancellation
            .mockReturnValue(false);

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'SEAT_RESTORATION_FAILED',
        );

        expect(
            bookingRepository.cancel
        ).toHaveBeenCalledWith(bookingId);

        expect(
            eventRepository.restoreSeatsForCancellation
        ).toHaveBeenCalledWith(eventId, 3);
    });

    it('should cancel the booking before restoring seats', () => {
        service.cancel(userId, bookingId);

        const cancellationOrder =
            bookingRepository.cancel
                .mock.invocationCallOrder[0]!;

        const restorationOrder =
            eventRepository.restoreSeatsForCancellation
                .mock.invocationCallOrder[0]!;

        expect(cancellationOrder).toBeLessThan(
            restorationOrder
        );
    });

    it('should preserve the original booking price and timestamp', () => {
        const result = service.cancel(userId, bookingId);

        expect(result.totalPricePaise).toBe(150000);

        expect(result.bookedAt).toBe(booking.bookedAt);

        expect(result.tickets).toBe(3);

        expect(result.userId).toBe(userId);

        expect(result.eventId).toBe(eventId);

        expect(
            bookingRepository.create
        ).not.toHaveBeenCalled();
    });

    it('should propagate database errors during cancellation', () => {
        const error = new Error('Database update failed');

        bookingRepository.cancel.mockImplementation(() => {
            throw error;
        });

        expect(
            () => service.cancel(userId, bookingId)
        ).toThrow(error);

        expect(
            eventRepository.restoreSeatsForCancellation
        ).not.toHaveBeenCalled();
    });

    it('should propagate database errors during seat restoration', () => {
        const error = new Error('Database is locked');

        eventRepository.restoreSeatsForCancellation
            .mockImplementation(() => {
                throw error;
            });

        expect(
            () => service.cancel(userId, bookingId)
        ).toThrow(error);
    });

    it('should prevent repeated cancellation from restoring seats twice', () => {
        service.cancel(userId, bookingId);

        bookingRepository.findById.mockReturnValue({
            ...booking,
            status: 'cancelled',
        });

        expectAppError(
            () => service.cancel(userId, bookingId),
            409,
            'BOOKING_ALREADY_CANCELLED',
        );

        expect(
            bookingRepository.cancel
        ).toHaveBeenCalledTimes(1);

        expect(
            eventRepository.restoreSeatsForCancellation
        ).toHaveBeenCalledTimes(1);
    });
});

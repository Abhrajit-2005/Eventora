import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { BookingService } from '../../../src/services/booking.service.js';

import { AppError } from '../../../src/errors/app.error.js';

import type { Event } from '../../../src/models/event.model.js';

import type {
    EventRepository,
} from '../../../src/interfaces/event.repository.js';

import type {
    BookingRepository,
} from '../../../src/interfaces/booking.repository.js';

import type {
    TransactionManager,
} from '../../../src/interfaces/transaction-manager.js';

import type {
    HistoricalEventRepository,
} from '../../../src/interfaces/historical-event.repository.js';

import type {
    BookingHistoryRepository,
} from '../../../src/interfaces/booking-history.repository.js';

describe('BookingService - booking creation', () => {
    const now = '2030-01-01T10:00:00.000Z';

    const userId = 1;
    const eventId = 10;

    const event: Event = {
        id: eventId,
        eventCode: 'EVT-001',
        name: 'Music Concert',
        venue: 'City Auditorium',
        category: 'concert',
        eventDateTime: '2030-06-01T18:00:00.000Z',
        ticketPricePaise: 50000,
        seatsAvailable: 10,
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
            eventRepository.decreaseAvailableSeats
        ).not.toHaveBeenCalled();

        expect(
            bookingRepository.create
        ).not.toHaveBeenCalled();
    }

    beforeEach(() => {
        vi.resetAllMocks();

        inTransaction = false;

        eventRepository.findById.mockImplementation(() => {
            expect(inTransaction).toBe(true);

            return { ...event };
        });

        eventRepository.decreaseAvailableSeats
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return true;
            });

        bookingRepository.create.mockImplementation(input => {
            expect(inTransaction).toBe(true);

            return {
                id: 100,
                ...input,
                status: 'confirmed',
            };
        });

        service = new BookingService(
            eventRepository,
            bookingRepository,
            transactionManager,
            () => new Date(now),
        );
    });

    it('should successfully create a confirmed booking', () => {
        const booking = service.book(userId, eventId, 2);

        expect(booking).toEqual({
            id: 100,
            userId,
            eventId,
            tickets: 2,
            totalPricePaise: 100000,
            bookedAt: now,
            status: 'confirmed',
        });

        expect(transactionRun).toHaveBeenCalledTimes(1);

        expect(
            eventRepository.findById
        ).toHaveBeenCalledWith(eventId);

        expect(
            eventRepository.decreaseAvailableSeats
        ).toHaveBeenCalledExactlyOnceWith(eventId, 2);

        expect(
            bookingRepository.create
        ).toHaveBeenCalledExactlyOnceWith({
            userId,
            eventId,
            tickets: 2,
            totalPricePaise: 100000,
            bookedAt: now,
        });
    });

    it.each([
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        -Infinity,
        Number.MAX_SAFE_INTEGER + 1,
    ])('should reject invalid ticket count: %s', tickets => {
        expectAppError(
            () => service.book(userId, eventId, tickets),
            400,
            'INVALID_TICKET_COUNT',
        );

        expect(transactionRun).not.toHaveBeenCalled();

        expectNoWrites();
    });

    it('should reject booking for a nonexistent event', () => {
        eventRepository.findById.mockReturnValue(null);

        expectAppError(
            () => service.book(userId, eventId, 2),
            404,
            'EVENT_NOT_FOUND',
        );

        expectNoWrites();
    });

    it('should reject booking for a soft-deleted event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            deletedAt: '2029-12-15T10:00:00.000Z',
        });

        expectAppError(
            () => service.book(userId, eventId, 2),
            404,
            'EVENT_NOT_FOUND',
        );

        expectNoWrites();
    });

    it('should reject booking for a past event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            eventDateTime: '2029-12-31T18:00:00.000Z',
        });

        expectAppError(
            () => service.book(userId, eventId, 2),
            409,
            'EVENT_ALREADY_STARTED',
        );

        expectNoWrites();
    });

    it('should reject booking at the exact event start time', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            eventDateTime: now,
        });

        expectAppError(
            () => service.book(userId, eventId, 2),
            409,
            'EVENT_ALREADY_STARTED',
        );

        expectNoWrites();
    });

    it('should reject booking when requested tickets exceed availability', () => {
        expectAppError(
            () => service.book(userId, eventId, 11),
            409,
            'INSUFFICIENT_SEATS',
        );

        expectNoWrites();
    });

    it('should reject booking for a sold-out event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            seatsAvailable: 0,
        });

        expectAppError(
            () => service.book(userId, eventId, 1),
            409,
            'INSUFFICIENT_SEATS',
        );

        expectNoWrites();
    });

    it('should allow booking all remaining seats', () => {
        const booking = service.book(userId, eventId, 10);

        expect(booking.tickets).toBe(10);

        expect(booking.totalPricePaise).toBe(500000);

        expect(
            eventRepository.decreaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 10);
    });

    it('should support free events', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            ticketPricePaise: 0,
        });

        const booking = service.book(userId, eventId, 2);

        expect(booking.totalPricePaise).toBe(0);
    });

    it('should reject total price integer overflow', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            ticketPricePaise: Number.MAX_SAFE_INTEGER,
        });

        expectAppError(
            () => service.book(userId, eventId, 2),
            400,
            'BOOKING_TOTAL_OVERFLOW',
        );

        expectNoWrites();
    });

    it('should allow a total price equal to the maximum safe integer', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            ticketPricePaise: Number.MAX_SAFE_INTEGER,
        });

        const booking = service.book(userId, eventId, 1);

        expect(booking.totalPricePaise).toBe(
            Number.MAX_SAFE_INTEGER
        );
    });

    it('should reject booking when the guarded seat deduction fails', () => {
        eventRepository.decreaseAvailableSeats
            .mockReturnValue(false);

        expectAppError(
            () => service.book(userId, eventId, 2),
            409,
            'INSUFFICIENT_SEATS',
        );

        expect(
            eventRepository.decreaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 2);

        expect(
            bookingRepository.create
        ).not.toHaveBeenCalled();
    });

    it('should deduct seats before creating the booking record', () => {
        service.book(userId, eventId, 2);

        const deductionOrder =
            eventRepository.decreaseAvailableSeats
                .mock.invocationCallOrder[0];

        const creationOrder =
            bookingRepository.create
                .mock.invocationCallOrder[0];

        expect(deductionOrder).toBeLessThan(creationOrder);
    });

    it('should preserve the price snapshot for existing bookings', () => {
        const firstBooking = service.book(userId, eventId, 2);

        eventRepository.findById.mockReturnValue({
            ...event,
            ticketPricePaise: 80000,
        });

        const secondBooking = service.book(userId, eventId, 2);

        expect(firstBooking.totalPricePaise).toBe(100000);

        expect(secondBooking.totalPricePaise).toBe(160000);
    });

    it('should propagate booking insertion failures', () => {
        const insertionError = new Error(
            'Booking insertion failed'
        );

        bookingRepository.create.mockImplementation(() => {
            throw insertionError;
        });

        expect(
            () => service.book(userId, eventId, 2)
        ).toThrow(insertionError);

        expect(
            eventRepository.decreaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 2);
    });

    it('should propagate database errors instead of reporting insufficient seats', () => {
        const databaseError = new Error(
            'database is locked'
        );

        eventRepository.decreaseAvailableSeats
            .mockImplementation(() => {
                throw databaseError;
            });

        expect(
            () => service.book(userId, eventId, 2)
        ).toThrow(databaseError);

        expect(
            bookingRepository.create
        ).not.toHaveBeenCalled();
    });
});

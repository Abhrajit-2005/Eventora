import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { BookingService } from '../../../src/services/booking.service.js';

import type {
    BookingDetails,
} from '../../../src/models/booking.model.js';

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
    BookingHistoryRepository,
} from '../../../src/interfaces/booking-history.repository.js';

import type {
    TransactionManager,
} from '../../../src/interfaces/transaction-manager.js';

describe('BookingService - my bookings', () => {
    const userId = 1;

    const booking: BookingDetails = {
        id: 100,
        userId,
        eventId: 10,
        tickets: 2,
        totalPricePaise: 100000,
        bookedAt: '2030-01-01T10:00:00.000Z',
        status: 'confirmed',

        event: {
            id: 10,
            eventCode: 'EVT-001',
            name: 'Music Concert',
            venue: 'City Auditorium',
            category: 'concert',
            eventDateTime: '2030-06-01T18:00:00.000Z',
            deletedAt: null,
        },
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

    const transactionManager: TransactionManager = {
        run<T>(operation: () => T): T {
            transactionRun();

            return operation();
        },
    };

    let service: BookingService;

    beforeEach(() => {
        vi.resetAllMocks();

        bookingRepository.findDetailsByUserId
            .mockReturnValue([booking]);

        service = new BookingService(
            eventRepository,
            bookingRepository,
            transactionManager,
            () => new Date('2030-01-02T10:00:00.000Z'),
        );
    });

    it('should return enriched booking history', () => {
        const result = service.getMyBookings(userId);

        expect(result).toEqual([booking]);
    });

    it('should retrieve bookings for the supplied user ID', () => {
        service.getMyBookings(userId);

        expect(
            bookingRepository.findDetailsByUserId
        ).toHaveBeenCalledExactlyOnceWith(userId);
    });

    it('should return an empty array when the user has no bookings', () => {
        bookingRepository.findDetailsByUserId
            .mockReturnValue([]);

        expect(
            service.getMyBookings(userId)
        ).toEqual([]);
    });

    it('should preserve cancelled bookings and soft-deleted event information', () => {
        const historicalBooking: BookingDetails = {
            ...booking,
            id: 101,
            status: 'cancelled',

            event: {
                ...booking.event,
                deletedAt: '2030-01-01T18:00:00.000Z',
            },
        };

        bookingRepository.findDetailsByUserId
            .mockReturnValue([
                historicalBooking,
                booking,
            ]);

        expect(
            service.getMyBookings(userId)
        ).toEqual([
            historicalBooking,
            booking,
        ]);
    });

    it('should preserve historical booking prices', () => {
        const result = service.getMyBookings(userId);

        expect(result[0]?.totalPricePaise).toBe(100000);

        expect(result[0]?.tickets).toBe(2);
    });

    it('should preserve deterministic repository ordering', () => {
        const newest: BookingDetails = {
            ...booking,
            id: 102,
            bookedAt: '2030-01-02T10:00:00.000Z',
        };

        const older: BookingDetails = {
            ...booking,
            id: 99,
            bookedAt: '2029-12-31T10:00:00.000Z',
        };

        bookingRepository.findDetailsByUserId
            .mockReturnValue([
                newest,
                booking,
                older,
            ]);

        expect(
            service.getMyBookings(userId)
                .map(item => item.id)
        ).toEqual([102, 100, 99]);
    });

    it('should retrieve bookings without starting a write transaction or modifying records', () => {
        service.getMyBookings(userId);

        expect(transactionRun).not.toHaveBeenCalled();

        expect(
            bookingRepository.create
        ).not.toHaveBeenCalled();

        expect(
            bookingRepository.cancel
        ).not.toHaveBeenCalled();

        expect(
            eventRepository.findById
        ).not.toHaveBeenCalled();

        expect(
            eventRepository.findByIdIncludingDeleted
        ).not.toHaveBeenCalled();

        expect(
            eventRepository.decreaseAvailableSeats
        ).not.toHaveBeenCalled();

        expect(
            eventRepository.restoreSeatsForCancellation
        ).not.toHaveBeenCalled();
    });

    it('should propagate unexpected database errors', () => {
        const databaseError = new Error(
            'Failed to retrieve booking history'
        );

        bookingRepository.findDetailsByUserId
            .mockImplementation(() => {
                throw databaseError;
            });

        expect(
            () => service.getMyBookings(userId)
        ).toThrow(databaseError);
    });
});

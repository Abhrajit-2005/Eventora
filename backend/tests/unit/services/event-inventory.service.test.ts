import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    EventInventoryService,
} from '../../../src/services/event-inventory.service.js';

import { AppError } from '../../../src/errors/app.error.js';

import type { Event } from '../../../src/models/event.model.js';

import type {
    EventRepository,
} from '../../../src/interfaces/event.repository.js';

import type {
    TransactionManager,
} from '../../../src/interfaces/transaction-manager.js';

describe('EventInventoryService - add seats', () => {
    const eventId = 10;

    const event: Event = {
        id: eventId,
        eventCode: 'EVT-001',
        name: 'Music Concert',
        venue: 'City Auditorium',
        category: 'concert',
        eventDateTime: '2030-06-01T18:00:00.000Z',
        ticketPricePaise: 50000,
        seatsAvailable: 100,
        createdAt: '2029-12-01T10:00:00.000Z',
        deletedAt: null,
    };

    const eventRepository = {
        findById:
            vi.fn<EventRepository['findById']>(),

        increaseAvailableSeats:
            vi.fn<EventRepository['increaseAvailableSeats']>(),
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

    let service: EventInventoryService;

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
            eventRepository.increaseAvailableSeats
        ).not.toHaveBeenCalled();
    }

    beforeEach(() => {
        vi.resetAllMocks();

        inTransaction = false;

        eventRepository.findById
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return { ...event };
            });

        eventRepository.increaseAvailableSeats
            .mockImplementation(() => {
                expect(inTransaction).toBe(true);

                return true;
            });

        service = new EventInventoryService(
            eventRepository,
            transactionManager,
        );
    });

    it('should increase available seats by the requested amount', () => {
        const result = service.addSeats(eventId, 50);

        expect(result).toEqual({
            ...event,
            seatsAvailable: 150,
        });

        expect(
            transactionRun
        ).toHaveBeenCalledTimes(1);

        expect(
            eventRepository.findById
        ).toHaveBeenCalledWith(eventId);

        expect(
            eventRepository.increaseAvailableSeats
        ).toHaveBeenCalledExactlyOnceWith(
            eventId,
            50,
        );
    });

    it.each([
        0,
        -1,
        1.5,
        NaN,
        Infinity,
        -Infinity,
        Number.MAX_SAFE_INTEGER + 1,
    ])('should reject invalid seat quantity: %s', seats => {
        expectAppError(
            () => service.addSeats(eventId, seats),
            400,
            'INVALID_SEAT_COUNT',
        );

        expect(transactionRun).not.toHaveBeenCalled();

        expect(
            eventRepository.findById
        ).not.toHaveBeenCalled();

        expectNoWrites();
    });

    it('should reject adding seats to a nonexistent event', () => {
        eventRepository.findById.mockReturnValue(null);

        expectAppError(
            () => service.addSeats(eventId, 50),
            404,
            'EVENT_NOT_FOUND',
        );

        expectNoWrites();
    });

    it('should reject adding seats to a soft-deleted event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            deletedAt: '2029-12-15T10:00:00.000Z',
        });

        expectAppError(
            () => service.addSeats(eventId, 50),
            404,
            'EVENT_NOT_FOUND',
        );

        expectNoWrites();
    });

    it('should allow adding seats to a past event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            eventDateTime: '2020-06-01T18:00:00.000Z',
            createdAt: '2019-12-01T10:00:00.000Z',
        });

        const result = service.addSeats(eventId, 50);

        expect(result.seatsAvailable).toBe(150);

        expect(
            eventRepository.increaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 50);
    });

    it('should allow adding seats to a sold-out event', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            seatsAvailable: 0,
        });

        const result = service.addSeats(eventId, 20);

        expect(result.seatsAvailable).toBe(20);

        expect(
            eventRepository.increaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 20);
    });

    it('should reject seat additions causing integer overflow', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            seatsAvailable: Number.MAX_SAFE_INTEGER - 2,
        });

        expectAppError(
            () => service.addSeats(eventId, 3),
            409,
            'SEAT_COUNT_OVERFLOW',
        );

        expectNoWrites();
    });

    it('should allow seat additions up to the maximum safe integer', () => {
        eventRepository.findById.mockReturnValue({
            ...event,
            seatsAvailable: Number.MAX_SAFE_INTEGER - 2,
        });

        const result = service.addSeats(eventId, 2);

        expect(result.seatsAvailable).toBe(
            Number.MAX_SAFE_INTEGER
        );

        expect(
            eventRepository.increaseAvailableSeats
        ).toHaveBeenCalledWith(eventId, 2);
    });

    it('should reject the operation when the guarded increment fails', () => {
        eventRepository.increaseAvailableSeats
            .mockReturnValue(false);

        expectAppError(
            () => service.addSeats(eventId, 50),
            409,
            'SEAT_INCREMENT_FAILED',
        );
    });

    it('should preserve all other event properties', () => {
        const result = service.addSeats(eventId, 25);

        expect(result).toEqual({
            ...event,
            seatsAvailable: 125,
        });
    });

    it('should propagate unexpected database errors', () => {
        const databaseError = new Error(
            'Database is locked'
        );

        eventRepository.increaseAvailableSeats
            .mockImplementation(() => {
                throw databaseError;
            });

        expect(
            () => service.addSeats(eventId, 50)
        ).toThrow(databaseError);
    });

    it('should not modify inventory when transaction acquisition fails', () => {
        const lockError = new Error(
            'Database is locked'
        );

        transactionRun.mockImplementation(() => {
            throw lockError;
        });

        expect(
            () => service.addSeats(eventId, 50)
        ).toThrow(lockError);

        expect(
            eventRepository.findById
        ).not.toHaveBeenCalled();

        expectNoWrites();
    });
});

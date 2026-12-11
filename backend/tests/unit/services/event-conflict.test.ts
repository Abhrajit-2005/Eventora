import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { EventService } from
    '../../../src/services/event.service.js';

import { AppError } from
    '../../../src/errors/app.error.js';

import { DuplicateEventCodeError } from
    '../../../src/errors/duplicate-event-code.error.js';

import type { EventRepository } from
    '../../../src/interfaces/event.repository.js';

import type { Event } from
    '../../../src/models/event.model.js';

describe('EventService database conflict handling', () => {
    const input = {
        eventCode: 'EVT001',
        name: 'Rock Music Festival',
        venue: 'Kolkata',
        category: 'Music',
        eventDateTime: '2030-06-15T18:00:00.000Z',
        ticketPricePaise: 150000,
        seatsAvailable: 100
    };

    const event: Event = {
        id: 1,
        ...input,
        createdAt: '2030-06-01T10:00:00.000Z',
        deletedAt: null
    };

    const repository = {
        create: vi.fn<EventRepository['create']>(),

        findById: vi.fn<EventRepository['findById']>(),

        findByCode: vi.fn<EventRepository['findByCode']>(),

        findUpcoming:
            vi.fn<EventRepository['findUpcoming']>(),

        search: vi.fn<EventRepository['search']>(),

        update: vi.fn<EventRepository['update']>(),

        softDelete:
            vi.fn<EventRepository['softDelete']>(),

        increaseAvailableSeats:
            vi.fn<EventRepository['increaseAvailableSeats']>(),

        decreaseAvailableSeats:
            vi.fn<EventRepository['decreaseAvailableSeats']>()
    } satisfies EventRepository;

    let service: EventService;

    beforeEach(() => {
        vi.resetAllMocks();

        service = new EventService(repository);

        repository.findByCode.mockReturnValue(null);

        repository.findById.mockReturnValue(event);
    });

    function expectDuplicateConflict(
        operation: () => unknown
    ) {
        let capturedError: unknown;

        try {
            operation();
        } catch (error) {
            capturedError = error;
        }

        expect(capturedError).toBeInstanceOf(AppError);

        expect(capturedError).toMatchObject({
            statusCode: 409,
            code: 'DUPLICATE_EVENT_CODE',
            message: 'An event with this code already exists'
        });
    }

    describe('create', () => {
        it('should translate repository duplicate errors into HTTP 409', () => {
            repository.create.mockImplementation(() => {
                throw new DuplicateEventCodeError();
            });

            expectDuplicateConflict(() => {
                service.create(input);
            });

            expect(repository.findByCode)
                .toHaveBeenCalledExactlyOnceWith(
                    input.eventCode
                );

            expect(repository.create)
                .toHaveBeenCalledTimes(1);
        });

        it('should preserve unexpected repository errors during creation', () => {
            const error = new Error('Database unavailable');

            repository.create.mockImplementation(() => {
                throw error;
            });

            let capturedError: unknown;

            try {
                service.create(input);
            } catch (err) {
                capturedError = err;
            }

            expect(capturedError).toBe(error);
        });
    });

    describe('update', () => {
        it('should translate repository duplicate errors into HTTP 409', () => {
            const changes = {
                eventCode: 'EVT002'
            };

            repository.update.mockImplementation(() => {
                throw new DuplicateEventCodeError();
            });

            expectDuplicateConflict(() => {
                service.update(1, changes);
            });

            expect(repository.findById)
                .toHaveBeenCalledExactlyOnceWith(1);

            expect(repository.findByCode)
                .toHaveBeenCalledExactlyOnceWith('EVT002');

            expect(repository.update)
                .toHaveBeenCalledExactlyOnceWith(
                    1,
                    changes
                );
        });

        it('should preserve unexpected repository errors during updates', () => {
            const error = new Error('Database unavailable');

            repository.update.mockImplementation(() => {
                throw error;
            });

            let capturedError: unknown;

            try {
                service.update(1, {
                    eventCode: 'EVT002'
                });
            } catch (err) {
                capturedError = err;
            }

            expect(capturedError).toBe(error);
        });
    });
});
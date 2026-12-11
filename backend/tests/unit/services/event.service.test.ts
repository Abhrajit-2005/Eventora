import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { EventService } from
    '../../../src/services/event.service.ts';

import { AppError } from
    '../../../src/errors/app.error.js';

import type { EventRepository } from
    '../../../src/interfaces/event.repository.js';

import type {
    Event,
    CreateEventInput
} from '../../../src/models/event.model.js';

type CreateEventRequest = Omit<
    CreateEventInput,
    'createdAt'
>;

describe('EventService', () => {
    const now = '2030-06-01T10:00:00.000Z';

    const input: CreateEventRequest = {
        eventCode: 'EVT001',
        name: 'Rock Music Festival',
        venue: 'Kolkata',
        category: 'Music',
        eventDateTime: '2030-06-15T18:00:00.000Z',
        ticketPricePaise: 150000,
        seatsAvailable: 100
    };

    const repository = {
        create: vi.fn<EventRepository['create']>(),
        findById: vi.fn<EventRepository['findById']>(),
        findByCode: vi.fn<EventRepository['findByCode']>(),
        findUpcoming: vi.fn<EventRepository['findUpcoming']>(),
        search: vi.fn<EventRepository['search']>(),
        update: vi.fn<EventRepository['update']>(),
        softDelete: vi.fn<EventRepository['softDelete']>(),
        increaseAvailableSeats:
            vi.fn<EventRepository['increaseAvailableSeats']>(),
        decreaseAvailableSeats:
            vi.fn<EventRepository['decreaseAvailableSeats']>()
    } satisfies EventRepository;

    let service: EventService;

    const createdEvent: Event = {
        id: 1,
        ...input,
        createdAt: now,
        deletedAt: null
    };

    beforeEach(() => {
        vi.resetAllMocks();

        vi.useFakeTimers();
        vi.setSystemTime(new Date(now));

        repository.findByCode.mockReturnValue(null);

        repository.create.mockImplementation((data) => ({
            id: 1,
            ...data,
            deletedAt: null
        }));

        service = new EventService(repository);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    function expectAppError(
        operation: () => unknown,
        code: string
    ): void {
        let error: unknown;

        try {
            operation();
        } catch (caught) {
            error = caught;
        }

        expect(error).toBeInstanceOf(AppError);

        expect(error).toMatchObject({ code });
    }

    describe('create', () => {
        it('should create and return a valid event', () => {
            const result = service.create(input);

            expect(result).toEqual(createdEvent);

            expect(repository.findByCode)
                .toHaveBeenCalledWith(input.eventCode);

            expect(repository.create)
                .toHaveBeenCalledExactlyOnceWith({
                    ...input,
                    createdAt: now
                });
        });

        it('should generate the creation timestamp', () => {
            service.create(input);

            expect(repository.create)
                .toHaveBeenCalledWith(
                    expect.objectContaining({
                        createdAt: now
                    })
                );
        });

        it('should reject duplicate event codes', () => {
            repository.findByCode.mockReturnValue(
                createdEvent
            );

            expectAppError(
                () => service.create(input),
                'DUPLICATE_EVENT_CODE'
            );

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it('should reject codes belonging to deleted events', () => {
            repository.findByCode.mockReturnValue({
                ...createdEvent,
                deletedAt: now
            });

            expectAppError(
                () => service.create(input),
                'DUPLICATE_EVENT_CODE'
            );

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it.each([
            'eventCode',
            'name',
            'venue',
            'category'
        ] as const)(
            'should reject blank %s',
            (field) => {
                expectAppError(
                    () => service.create({
                        ...input,
                        [field]: '   '
                    }),
                    'VALIDATION_ERROR'
                );

                expect(repository.create)
                    .not.toHaveBeenCalled();
            }
        );

        it.each([
            '',
            'invalid-date'
        ])('should reject invalid event date %s', (date) => {
            expectAppError(
                () => service.create({
                    ...input,
                    eventDateTime: date
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it.each([
            -100,
            1500.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid ticket price %s', (price) => {
            expectAppError(
                () => service.create({
                    ...input,
                    ticketPricePaise: price
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it.each([
            -10,
            2.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid seat availability %s', (seats) => {
            expectAppError(
                () => service.create({
                    ...input,
                    seatsAvailable: seats
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it('should support free events', () => {
            const event = service.create({
                ...input,
                ticketPricePaise: 0
            });

            expect(event.ticketPricePaise).toBe(0);
        });

        it('should support events with zero available seats', () => {
            const event = service.create({
                ...input,
                seatsAvailable: 0
            });

            expect(event.seatsAvailable).toBe(0);
        });

        it('should normalize event timestamps to UTC', () => {
            const event = service.create({
                ...input,
                eventDateTime: '2030-06-15T18:00:00+05:30'
            });

            expect(event.eventDateTime)
                .toBe('2030-06-15T12:30:00.000Z');

            expect(repository.create)
                .toHaveBeenCalledWith(
                    expect.objectContaining({
                        eventDateTime:
                            '2030-06-15T12:30:00.000Z'
                    })
                );
        });

        it('should allow creating historical event records', () => {
            const event = service.create({
                ...input,
                eventDateTime: '2030-05-01T18:00:00.000Z'
            });

            expect(event.eventDateTime)
                .toBe('2030-05-01T18:00:00.000Z');
        });

        it('should propagate unexpected repository errors', () => {
            const error = new Error('Database unavailable');

            repository.create.mockImplementation(() => {
                throw error;
            });

            expect(() => service.create(input))
                .toThrow(error);
        });
    });
});
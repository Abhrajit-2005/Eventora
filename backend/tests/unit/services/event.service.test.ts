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
    CreateEventInput,
    EventSearchFilters,
    UpdateEventInput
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

    describe('findUpcoming', () => {
        it('should return all upcoming events', () => {
            const secondEvent: Event = {
                ...createdEvent,
                id: 2,
                eventCode: 'EVT002',
                name: 'Tech Conference'
            };

            repository.findUpcoming.mockReturnValue([
                createdEvent,
                secondEvent
            ]);

            expect(service.findUpcoming()).toEqual([
                createdEvent,
                secondEvent
            ]);
        });

        it('should pass the current UTC timestamp to the repository', () => {
            repository.findUpcoming.mockReturnValue([]);

            service.findUpcoming();

            expect(repository.findUpcoming)
                .toHaveBeenCalledExactlyOnceWith(now);
        });

        it('should return an empty array when no upcoming events exist', () => {
            repository.findUpcoming.mockReturnValue([]);

            expect(service.findUpcoming()).toEqual([]);
        });

        it('should propagate unexpected repository errors', () => {
            const error = new Error('Database unavailable');

            repository.findUpcoming.mockImplementation(() => {
                throw error;
            });

            expect(() => service.findUpcoming())
                .toThrow(error);
        });
    });

    describe('findById', () => {
        it('should return an existing active event', () => {
            repository.findById.mockReturnValue(createdEvent);

            expect(service.findById(1)).toEqual(createdEvent);

            expect(repository.findById)
                .toHaveBeenCalledExactlyOnceWith(1);
        });

        it('should reject a nonexistent event', () => {
            repository.findById.mockReturnValue(null);

            expectAppError(
                () => service.findById(99999),
                'EVENT_NOT_FOUND'
            );
        });

        it('should reject a soft-deleted event', () => {
            repository.findById.mockReturnValue({
                ...createdEvent,
                deletedAt: now
            });

            expectAppError(
                () => service.findById(1),
                'EVENT_NOT_FOUND'
            );
        });

        it('should allow retrieval of an active past event', () => {
            const pastEvent: Event = {
                ...createdEvent,
                eventDateTime: '2030-05-01T10:00:00.000Z'
            };

            repository.findById.mockReturnValue(pastEvent);

            expect(service.findById(1)).toEqual(pastEvent);
        });

        it.each([
            0,
            -1,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid event ID %s', (id) => {
            expectAppError(
                () => service.findById(id),
                'VALIDATION_ERROR'
            );

            expect(repository.findById)
                .not.toHaveBeenCalled();
        });
    });

    describe('search', () => {
        beforeEach(() => {
            repository.search.mockReturnValue([createdEvent]);
        });

        it('should return matching events', () => {
            expect(
                service.search({ name: 'Music' })
            ).toEqual([createdEvent]);
        });

        it('should forward valid filters and the current timestamp', () => {
            const filters: EventSearchFilters = {
                name: 'Music',
                venue: 'Kolkata',
                category: 'Music',
                startDate: '2030-06-10T00:00:00.000Z',
                endDate: '2030-06-20T23:59:59.999Z',
                minPricePaise: 100000,
                maxPricePaise: 200000
            };

            service.search(filters);

            expect(repository.search)
                .toHaveBeenCalledExactlyOnceWith(filters, now);
        });

        it('should support empty search filters', () => {
            expect(service.search({})).toEqual([createdEvent]);

            expect(repository.search)
                .toHaveBeenCalledExactlyOnceWith({}, now);
        });

        it('should return an empty array when no events match', () => {
            repository.search.mockReturnValue([]);

            expect(
                service.search({ name: 'Unknown' })
            ).toEqual([]);
        });

        it.each([
            'name',
            'venue',
            'category'
        ] as const)(
            'should reject blank search filter %s',
            (field) => {
                expectAppError(
                    () => service.search({
                        [field]: '   '
                    }),
                    'VALIDATION_ERROR'
                );

                expect(repository.search)
                    .not.toHaveBeenCalled();
            }
        );

        it.each([
            'startDate',
            'endDate'
        ] as const)(
            'should reject invalid %s',
            (field) => {
                expectAppError(
                    () => service.search({
                        [field]: 'invalid-date'
                    }),
                    'VALIDATION_ERROR'
                );

                expect(repository.search)
                    .not.toHaveBeenCalled();
            }
        );

        it('should reject a start date after the end date', () => {
            expectAppError(
                () => service.search({
                    startDate: '2030-06-20T00:00:00.000Z',
                    endDate: '2030-06-10T00:00:00.000Z'
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.search)
                .not.toHaveBeenCalled();
        });

        it('should allow equal start and end dates', () => {
            const date = '2030-06-15T18:00:00.000Z';

            service.search({
                startDate: date,
                endDate: date
            });

            expect(repository.search)
                .toHaveBeenCalledWith({
                    startDate: date,
                    endDate: date
                }, now);
        });

        it('should normalize search timestamps to UTC', () => {
            service.search({
                startDate: '2030-06-10T10:00:00+05:30',
                endDate: '2030-06-20T18:00:00+05:30'
            });

            expect(repository.search)
                .toHaveBeenCalledWith({
                    startDate: '2030-06-10T04:30:00.000Z',
                    endDate: '2030-06-20T12:30:00.000Z'
                }, now);
        });

        it('should compare date ranges after UTC normalization', () => {
            expectAppError(
                () => service.search({
                    startDate: '2030-06-10T10:00:00-05:00',
                    endDate: '2030-06-10T12:00:00+05:30'
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.search)
                .not.toHaveBeenCalled();
        });

        describe.each([
            'minPricePaise',
            'maxPricePaise'
        ] as const)('%s validation', (field) => {
            it.each([
                -100,
                10.5,
                NaN,
                Infinity,
                Number.MAX_SAFE_INTEGER + 1
            ])('should reject invalid price %s', (price) => {
                expectAppError(
                    () => service.search({
                        [field]: price
                    }),
                    'VALIDATION_ERROR'
                );

                expect(repository.search)
                    .not.toHaveBeenCalled();
            });
        });

        it('should reject a minimum price greater than the maximum price', () => {
            expectAppError(
                () => service.search({
                    minPricePaise: 200000,
                    maxPricePaise: 100000
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.search)
                .not.toHaveBeenCalled();
        });

        it('should allow equal minimum and maximum prices', () => {
            const filters = {
                minPricePaise: 150000,
                maxPricePaise: 150000
            };

            service.search(filters);

            expect(repository.search)
                .toHaveBeenCalledWith(filters, now);
        });

        it('should support zero-valued price filters', () => {
            service.search({
                minPricePaise: 0,
                maxPricePaise: 0
            });

            expect(repository.search)
                .toHaveBeenCalledWith({
                    minPricePaise: 0,
                    maxPricePaise: 0
                }, now);
        });

        it('should reject a positive minimum price with zero maximum price', () => {
            expectAppError(
                () => service.search({
                    minPricePaise: 100,
                    maxPricePaise: 0
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.search)
                .not.toHaveBeenCalled();
        });

        it('should not modify the original search filters', () => {
            const filters: EventSearchFilters = {
                startDate: '2030-06-10T10:00:00+05:30',
                minPricePaise: 100000
            };

            const original = { ...filters };

            service.search(filters);

            expect(filters).toEqual(original);
        });

        it('should propagate unexpected repository errors', () => {
            const error = new Error('Database unavailable');

            repository.search.mockImplementation(() => {
                throw error;
            });

            expect(() => service.search({}))
                .toThrow(error);
        });
    });

    describe('update', () => {
        beforeEach(() => {
            repository.findById.mockReturnValue(createdEvent);

            repository.update.mockImplementation(
                (_id, changes) => ({
                    ...createdEvent,
                    ...changes
                })
            );
        });

        it('should update all permitted event fields', () => {
            const changes: UpdateEventInput = {
                eventCode: 'UPDATED001',
                name: 'Updated Music Festival',
                venue: 'Mumbai',
                category: 'Entertainment',
                eventDateTime: '2030-07-15T18:00:00.000Z',
                ticketPricePaise: 200000
            };

            expect(service.update(1, changes)).toEqual({
                ...createdEvent,
                ...changes
            });

            expect(repository.update)
                .toHaveBeenCalledExactlyOnceWith(1, changes);
        });

        it('should support partial event updates', () => {
            const changes = {
                name: 'Updated Event'
            };

            expect(service.update(1, changes)).toEqual({
                ...createdEvent,
                ...changes
            });

            expect(repository.update)
                .toHaveBeenCalledExactlyOnceWith(1, changes);
        });

        it('should return the unchanged event for empty input', () => {
            expect(service.update(1, {}))
                .toEqual(createdEvent);

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should reject updates to nonexistent events', () => {
            repository.findById.mockReturnValue(null);

            expectAppError(
                () => service.update(99999, {
                    name: 'Updated Event'
                }),
                'EVENT_NOT_FOUND'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should reject updates to soft-deleted events', () => {
            repository.findById.mockReturnValue({
                ...createdEvent,
                deletedAt: now
            });

            expectAppError(
                () => service.update(1, {
                    name: 'Updated Event'
                }),
                'EVENT_NOT_FOUND'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it.each([
            0,
            -1,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid event ID %s', (id) => {
            expectAppError(
                () => service.update(id, {
                    name: 'Updated Event'
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.findById)
                .not.toHaveBeenCalled();

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should reject duplicate event codes', () => {
            repository.findByCode.mockReturnValue({
                ...createdEvent,
                id: 2,
                eventCode: 'EVT002'
            });

            expectAppError(
                () => service.update(1, {
                    eventCode: 'EVT002'
                }),
                'DUPLICATE_EVENT_CODE'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should reject event codes belonging to deleted events', () => {
            repository.findByCode.mockReturnValue({
                ...createdEvent,
                id: 2,
                eventCode: 'EVT002',
                deletedAt: now
            });

            expectAppError(
                () => service.update(1, {
                    eventCode: 'EVT002'
                }),
                'DUPLICATE_EVENT_CODE'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should allow retaining the original event code', () => {
            repository.findByCode.mockReturnValue(
                createdEvent
            );

            expect(
                service.update(1, {
                    eventCode: createdEvent.eventCode
                })
            ).toEqual(createdEvent);
        });

        it('should allow changing to an available event code', () => {
            repository.findByCode.mockReturnValue(null);

            expect(
                service.update(1, {
                    eventCode: 'NEW001'
                })
            ).toEqual({
                ...createdEvent,
                eventCode: 'NEW001'
            });

            expect(repository.findByCode)
                .toHaveBeenCalledWith('NEW001');
        });

        it.each([
            'eventCode',
            'name',
            'venue',
            'category'
        ] as const)(
            'should reject blank updated %s',
            (field) => {
                expectAppError(
                    () => service.update(1, {
                        [field]: '   '
                    }),
                    'VALIDATION_ERROR'
                );

                expect(repository.update)
                    .not.toHaveBeenCalled();
            }
        );

        it.each([
            -100,
            10.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid updated price %s', (price) => {
            expectAppError(
                () => service.update(1, {
                    ticketPricePaise: price
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should allow updating ticket price to zero', () => {
            const event = service.update(1, {
                ticketPricePaise: 0
            });

            expect(event.ticketPricePaise).toBe(0);

            expect(repository.update)
                .toHaveBeenCalledWith(1, {
                    ticketPricePaise: 0
                });
        });

        it.each([
            '',
            'invalid-date'
        ])('should reject invalid updated date %s', (date) => {
            expectAppError(
                () => service.update(1, {
                    eventDateTime: date
                }),
                'VALIDATION_ERROR'
            );

            expect(repository.update)
                .not.toHaveBeenCalled();
        });

        it('should normalize updated timestamps to UTC', () => {
            const event = service.update(1, {
                eventDateTime: '2030-07-15T18:00:00+05:30'
            });

            expect(event.eventDateTime)
                .toBe('2030-07-15T12:30:00.000Z');

            expect(repository.update)
                .toHaveBeenCalledWith(1, {
                    eventDateTime: '2030-07-15T12:30:00.000Z'
                });
        });

        it('should protect immutable event fields', () => {
            const changes = {
                name: 'Updated Event',
                id: 99999,
                seatsAvailable: 999,
                createdAt: '2040-01-01T00:00:00.000Z',
                deletedAt: now
            };

            expect(service.update(1, changes)).toEqual({
                ...createdEvent,
                name: 'Updated Event'
            });

            expect(repository.update)
                .toHaveBeenCalledExactlyOnceWith(1, {
                    name: 'Updated Event'
                });
        });

        it('should not mutate the original update input', () => {
            const changes: UpdateEventInput = {
                name: 'Updated Event',
                eventDateTime: '2030-07-15T18:00:00+05:30'
            };

            const original = { ...changes };

            service.update(1, changes);

            expect(changes).toEqual(original);
        });

        it('should handle an event disappearing before update', () => {
            repository.update.mockReturnValue(null);

            expectAppError(
                () => service.update(1, {
                    name: 'Updated Event'
                }),
                'EVENT_NOT_FOUND'
            );
        });

        it('should propagate unexpected repository errors', () => {
            const error = new Error('Database unavailable');

            repository.update.mockImplementation(() => {
                throw error;
            });

            expect(() => service.update(1, {
                name: 'Updated Event'
            })).toThrow(error);
        });
    });

    describe('delete', () => {
        beforeEach(() => {
            repository.findById.mockReturnValue(createdEvent);
            repository.softDelete.mockReturnValue(true);
        });

        it('should successfully delete an active event', () => {
            expect(service.delete(1)).toBeUndefined();

            expect(repository.softDelete)
                .toHaveBeenCalledExactlyOnceWith(1, now);
        });

        it('should generate the deletion timestamp', () => {
            const deletionTime = '2030-06-02T12:00:00.000Z';

            vi.setSystemTime(new Date(deletionTime));

            service.delete(1);

            expect(repository.softDelete)
                .toHaveBeenCalledWith(1, deletionTime);
        });

        it('should reject deletion of nonexistent events', () => {
            repository.findById.mockReturnValue(null);

            expectAppError(
                () => service.delete(99999),
                'EVENT_NOT_FOUND'
            );

            expect(repository.softDelete)
                .not.toHaveBeenCalled();
        });

        it('should reject deletion of already deleted events', () => {
            repository.findById.mockReturnValue({
                ...createdEvent,
                deletedAt: now
            });

            expectAppError(
                () => service.delete(1),
                'EVENT_NOT_FOUND'
            );

            expect(repository.softDelete)
                .not.toHaveBeenCalled();
        });

        it.each([
            0,
            -1,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1
        ])('should reject invalid event ID %s', (id) => {
            expectAppError(
                () => service.delete(id),
                'VALIDATION_ERROR'
            );

            expect(repository.findById)
                .not.toHaveBeenCalled();

            expect(repository.softDelete)
                .not.toHaveBeenCalled();
        });

        it('should handle an event disappearing before deletion', () => {
            repository.softDelete.mockReturnValue(false);

            expectAppError(
                () => service.delete(1),
                'EVENT_NOT_FOUND'
            );
        });

        it('should propagate unexpected repository errors', () => {
            const error = new Error('Database unavailable');

            repository.softDelete.mockImplementation(() => {
                throw error;
            });

            expect(() => service.delete(1))
                .toThrow(error);
        });
    });
});
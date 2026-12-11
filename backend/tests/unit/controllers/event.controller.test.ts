import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import type {
    Request,
    Response,
    NextFunction
} from 'express';

import { EventController } from
    '../../../src/controllers/event.controller.ts';

import { AppError } from
    '../../../src/errors/app.error.js';

import type { EventService } from
    '../../../src/services/event.service.js';

import type {
    Event,
    EventSearchFilters,
    UpdateEventInput
} from '../../../src/models/event.model.js';

describe('EventController', () => {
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

    const service = {
        create: vi.fn<EventService['create']>(),

        findUpcoming:
            vi.fn<EventService['findUpcoming']>(),

        search: vi.fn<EventService['search']>(),

        update: vi.fn<EventService['update']>(),

        delete: vi.fn<EventService['delete']>()
    };

    let controller: EventController;

    function createHttpMocks(
        request: Partial<Request> = {},
        locals: Record<string, unknown> = {}
    ) {
        const req = {
            body: {},
            params: {},
            query: {},
            ...request
        } as Request;

        const status = vi.fn();
        const json = vi.fn();
        const end = vi.fn();

        const res = {
            status,
            json,
            end,
            locals
        } as unknown as Response;

        status.mockReturnValue(res);
        json.mockReturnValue(res);
        end.mockReturnValue(res);

        const next = vi.fn() as unknown as
            NextFunction & ReturnType<typeof vi.fn>;

        return {
            req,
            res,
            next,
            status,
            json,
            end
        };
    }

    beforeEach(() => {
        vi.resetAllMocks();

        controller = new EventController(service);
    });

    describe('create', () => {
        it('should create an event and return HTTP 201', async () => {
            service.create.mockReturnValue(event);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks({
                body: input
            });

            await controller.create(req, res, next);

            expect(service.create)
                .toHaveBeenCalledExactlyOnceWith(input);

            expect(status).toHaveBeenCalledWith(201);

            expect(json).toHaveBeenCalledWith({
                event
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should forward duplicate event code errors', async () => {
            const error = new AppError(
                409,
                'DUPLICATE_EVENT_CODE',
                'An event with this code already exists'
            );

            service.create.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks({
                body: input
            });

            await controller.create(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });
    });

    describe('findUpcoming', () => {
        it('should return upcoming events with HTTP 200', async () => {
            service.findUpcoming.mockReturnValue([event]);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks();

            await controller.findUpcoming(req, res, next);

            expect(service.findUpcoming)
                .toHaveBeenCalledExactlyOnceWith();

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                events: [event]
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should return an empty events array', async () => {
            service.findUpcoming.mockReturnValue([]);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks();

            await controller.findUpcoming(req, res, next);

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                events: []
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should forward unexpected service errors', async () => {
            const error = new Error('Database unavailable');

            service.findUpcoming.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks();

            await controller.findUpcoming(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });
    });

    describe('search', () => {
        it('should search using validated query parameters', async () => {
            const filters: EventSearchFilters = {
                name: 'Music',
                minPricePaise: 100000,
                maxPricePaise: 200000
            };

            service.search.mockReturnValue([event]);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {
                    query: {
                        name: 'Music',
                        minPricePaise: '100000',
                        maxPricePaise: '200000'
                    }
                },
                {
                    validatedQuery: filters
                }
            );

            await controller.search(req, res, next);

            expect(service.search)
                .toHaveBeenCalledExactlyOnceWith(filters);

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                events: [event]
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should support empty search filters', async () => {
            service.search.mockReturnValue([event]);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {},
                {
                    validatedQuery: {}
                }
            );

            await controller.search(req, res, next);

            expect(service.search)
                .toHaveBeenCalledExactlyOnceWith({});

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                events: [event]
            });
        });

        it('should return an empty array when no events match', async () => {
            service.search.mockReturnValue([]);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {},
                {
                    validatedQuery: {
                        name: 'Unknown'
                    }
                }
            );

            await controller.search(req, res, next);

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                events: []
            });
        });

        it('should forward invalid search range errors', async () => {
            const error = new AppError(
                400,
                'VALIDATION_ERROR',
                'Minimum price must not exceed maximum price'
            );

            service.search.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {},
                {
                    validatedQuery: {
                        minPricePaise: 200000,
                        maxPricePaise: 100000
                    }
                }
            );

            await controller.search(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });
    });

    describe('update', () => {
        it('should update an event using validated input', async () => {
            const changes: UpdateEventInput = {
                name: 'Updated Music Festival'
            };

            const updatedEvent = {
                ...event,
                ...changes
            };

            service.update.mockReturnValue(updatedEvent);

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {
                    body: changes,
                    params: {
                        id: '1'
                    }
                },
                {
                    validatedParams: {
                        id: 1
                    }
                }
            );

            await controller.update(req, res, next);

            expect(service.update)
                .toHaveBeenCalledExactlyOnceWith(
                    1,
                    changes
                );

            expect(status).toHaveBeenCalledWith(200);

            expect(json).toHaveBeenCalledWith({
                event: updatedEvent
            });

            expect(next).not.toHaveBeenCalled();
        });

        it('should forward event not found errors', async () => {
            const error = new AppError(
                404,
                'EVENT_NOT_FOUND',
                'Event not found'
            );

            service.update.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {
                    body: {
                        name: 'Updated Event'
                    }
                },
                {
                    validatedParams: {
                        id: 999
                    }
                }
            );

            await controller.update(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });

        it('should forward duplicate event code errors', async () => {
            const error = new AppError(
                409,
                'DUPLICATE_EVENT_CODE',
                'An event with this code already exists'
            );

            service.update.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json
            } = createHttpMocks(
                {
                    body: {
                        eventCode: 'EVT002'
                    }
                },
                {
                    validatedParams: {
                        id: 1
                    }
                }
            );

            await controller.update(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });
    });

    describe('delete', () => {
        it('should delete an event and return HTTP 204', async () => {
            service.delete.mockReturnValue(undefined);

            const {
                req,
                res,
                next,
                status,
                json,
                end
            } = createHttpMocks(
                {
                    params: {
                        id: '1'
                    }
                },
                {
                    validatedParams: {
                        id: 1
                    }
                }
            );

            await controller.delete(req, res, next);

            expect(service.delete)
                .toHaveBeenCalledExactlyOnceWith(1);

            expect(status).toHaveBeenCalledWith(204);

            expect(end).toHaveBeenCalledTimes(1);

            expect(json).not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
        });

        it('should forward event not found errors', async () => {
            const error = new AppError(
                404,
                'EVENT_NOT_FOUND',
                'Event not found'
            );

            service.delete.mockImplementation(() => {
                throw error;
            });

            const {
                req,
                res,
                next,
                status,
                json,
                end
            } = createHttpMocks(
                {},
                {
                    validatedParams: {
                        id: 999
                    }
                }
            );

            await controller.delete(req, res, next);

            expect(next)
                .toHaveBeenCalledExactlyOnceWith(error);

            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
            expect(end).not.toHaveBeenCalled();
        });
    });
});
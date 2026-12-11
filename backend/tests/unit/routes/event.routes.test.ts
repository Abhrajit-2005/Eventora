import express from 'express';
import request from 'supertest';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import type { ErrorRequestHandler } from 'express';

import { createEventRouter } from
    '../../../src/routes/event.routes.ts';

import { EventController } from
    '../../../src/controllers/event.controller.js';

import { AppError } from
    '../../../src/errors/app.error.js';

import type { EventService } from
    '../../../src/services/event.service.js';

import type { TokenService } from
    '../../../src/interfaces/token-service.js';

import type { Event } from
    '../../../src/models/event.model.js';

describe('Event Routes', () => {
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
        findUpcoming: vi.fn<EventService['findUpcoming']>(),
        search: vi.fn<EventService['search']>(),
        update: vi.fn<EventService['update']>(),
        delete: vi.fn<EventService['delete']>()
    };

    const tokenService = {
        sign: vi.fn<TokenService['sign']>(),
        verify: vi.fn<TokenService['verify']>()
    } satisfies TokenService;

    beforeEach(() => {
        vi.resetAllMocks();

        tokenService.verify.mockImplementation(token => {
            if (token === 'admin-token') {
                return {
                    userId: 1,
                    role: 'admin'
                };
            }

            if (token === 'customer-token') {
                return {
                    userId: 2,
                    role: 'customer'
                };
            }

            return null;
        });

        service.create.mockReturnValue(event);
        service.findUpcoming.mockReturnValue([event]);
        service.search.mockReturnValue([event]);

        service.update.mockImplementation(
            (_id, changes) => ({
                ...event,
                ...changes
            })
        );
    });

    function createTestApp() {
        const app = express();

        app.use(express.json());

        const controller = new EventController(service);

        app.use(
            '/api/events',
            createEventRouter(controller, tokenService)
        );

        const errorHandler: ErrorRequestHandler = (
            error,
            _req,
            res,
            _next
        ) => {
            if (error instanceof AppError) {
                res.status(error.statusCode).json({
                    error: {
                        code: error.code,
                        message: error.message
                    }
                });

                return;
            }

            res.status(500).json({
                error: {
                    code: 'INTERNAL_SERVER_ERROR',
                    message: 'Unexpected error'
                }
            });
        };

        app.use(errorHandler);

        return app;
    }

    function expectNoServiceCalls() {
        for (const method of Object.values(service)) {
            expect(method).not.toHaveBeenCalled();
        }
    }

    const endpoints = [
        ['post', '/api/events'],
        ['get', '/api/events'],
        ['get', '/api/events/search'],
        ['put', '/api/events/1'],
        ['delete', '/api/events/1']
    ] as const;

    const adminEndpoints = [
        ['post', '/api/events'],
        ['put', '/api/events/1'],
        ['delete', '/api/events/1']
    ] as const;

    describe('Authentication', () => {
        it.each(endpoints)(
            'should reject unauthenticated %s %s',
            async (method, path) => {
                const response = await request(
                    createTestApp()
                )[method](path);

                expect(response.status).toBe(401);

                expect(response.body.error.code)
                    .toBe('UNAUTHORIZED');

                expectNoServiceCalls();
            }
        );

        it.each(endpoints)(
            'should reject invalid tokens for %s %s',
            async (method, path) => {
                const response = await request(
                    createTestApp()
                )[method](path)
                    .set(
                        'Authorization',
                        'Bearer invalid-token'
                    );

                expect(response.status).toBe(401);

                expectNoServiceCalls();
            }
        );

        it('should reject malformed authorization headers', async () => {
            const response = await request(createTestApp())
                .get('/api/events')
                .set(
                    'Authorization',
                    'Basic customer-token'
                );

            expect(response.status).toBe(401);

            expectNoServiceCalls();
        });
    });

    describe('Authorization', () => {
        it.each(adminEndpoints)(
            'should reject customer access to %s %s',
            async (method, path) => {
                const response = await request(
                    createTestApp()
                )[method](path)
                    .set(
                        'Authorization',
                        'Bearer customer-token'
                    );

                expect(response.status).toBe(403);

                expect(response.body.error.code)
                    .toBe('FORBIDDEN');

                expectNoServiceCalls();
            }
        );

        it('should authorize before validating admin request bodies', async () => {
            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer customer-token'
                )
                .send({
                    name: ''
                });

            expect(response.status).toBe(403);

            expectNoServiceCalls();
        });

        it('should prevent role escalation through request bodies', async () => {
            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer customer-token'
                )
                .send({
                    ...input,
                    role: 'admin'
                });

            expect(response.status).toBe(403);

            expectNoServiceCalls();
        });
    });

    describe('POST /api/events', () => {
        it('should allow administrators to create events', async () => {
            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send(input);

            expect(response.status).toBe(201);

            expect(response.body).toEqual({
                event
            });

            expect(service.create)
                .toHaveBeenCalledExactlyOnceWith(input);
        });

        it('should reject invalid event creation requests', async () => {
            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send({
                    ...input,
                    seatsAvailable: -10
                });

            expect(response.status).toBe(400);

            expect(response.body.error.code)
                .toBe('VALIDATION_ERROR');

            expectNoServiceCalls();
        });

        it('should reject unexpected event properties', async () => {
            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send({
                    ...input,
                    id: 999
                });

            expect(response.status).toBe(400);

            expectNoServiceCalls();
        });

        it('should propagate duplicate event code errors', async () => {
            service.create.mockImplementation(() => {
                throw new AppError(
                    409,
                    'DUPLICATE_EVENT_CODE',
                    'An event with this code already exists'
                );
            });

            const response = await request(createTestApp())
                .post('/api/events')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send(input);

            expect(response.status).toBe(409);

            expect(response.body.error.code)
                .toBe('DUPLICATE_EVENT_CODE');
        });
    });

    describe('GET /api/events', () => {
        it.each([
            'customer-token',
            'admin-token'
        ])('should allow upcoming event retrieval with %s', async token => {
            const response = await request(createTestApp())
                .get('/api/events')
                .set(
                    'Authorization',
                    `Bearer ${token}`
                );

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                events: [event]
            });

            expect(service.findUpcoming)
                .toHaveBeenCalledExactlyOnceWith();
        });

        it('should return an empty array when no events exist', async () => {
            service.findUpcoming.mockReturnValue([]);

            const response = await request(createTestApp())
                .get('/api/events')
                .set(
                    'Authorization',
                    'Bearer customer-token'
                );

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                events: []
            });
        });
    });

    describe('GET /api/events/search', () => {
        it.each([
            'customer-token',
            'admin-token'
        ])('should allow event searching with %s', async token => {
            const response = await request(createTestApp())
                .get('/api/events/search')
                .set(
                    'Authorization',
                    `Bearer ${token}`
                )
                .query({
                    name: 'Music'
                });

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                events: [event]
            });

            expect(service.search)
                .toHaveBeenCalledExactlyOnceWith({
                    name: 'Music'
                });
        });

        it('should pass transformed query parameters to the service', async () => {
            const response = await request(createTestApp())
                .get('/api/events/search')
                .set(
                    'Authorization',
                    'Bearer customer-token'
                )
                .query({
                    name: 'Music',
                    minPricePaise: '0',
                    maxPricePaise: '200000',
                    startDate: '2030-06-10',
                    endDate: '2030-06-20'
                });

            expect(response.status).toBe(200);

            expect(service.search)
                .toHaveBeenCalledExactlyOnceWith({
                    name: 'Music',
                    minPricePaise: 0,
                    maxPricePaise: 200000,
                    startDate: '2030-06-10T00:00:00.000Z',
                    endDate: '2030-06-20T23:59:59.999Z'
                });
        });

        it('should support empty search filters', async () => {
            const response = await request(createTestApp())
                .get('/api/events/search')
                .set(
                    'Authorization',
                    'Bearer customer-token'
                );

            expect(response.status).toBe(200);

            expect(service.search)
                .toHaveBeenCalledExactlyOnceWith({});
        });

        it.each([
            'maxPricePaise=abc',
            'minPricePaise=-10',
            'name=Music&name=Sports',
            'startDate=2030-02-30',
            'unexpected=value'
        ])('should reject invalid search query %s', async query => {
            const response = await request(createTestApp())
                .get(`/api/events/search?${query}`)
                .set(
                    'Authorization',
                    'Bearer customer-token'
                );

            expect(response.status).toBe(400);

            expectNoServiceCalls();
        });
    });

    describe('PUT /api/events/:id', () => {
        it('should allow administrators to update events', async () => {
            const changes = {
                name: 'Updated Music Festival'
            };

            const response = await request(createTestApp())
                .put('/api/events/1')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send(changes);

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                event: {
                    ...event,
                    ...changes
                }
            });

            expect(service.update)
                .toHaveBeenCalledExactlyOnceWith(
                    1,
                    changes
                );
        });

        it('should reject invalid event IDs', async () => {
            const response = await request(createTestApp())
                .put('/api/events/abc')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send({
                    name: 'Updated Event'
                });

            expect(response.status).toBe(400);

            expectNoServiceCalls();
        });

        it('should reject prohibited update fields', async () => {
            const response = await request(createTestApp())
                .put('/api/events/1')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send({
                    seatsAvailable: 500
                });

            expect(response.status).toBe(400);

            expectNoServiceCalls();
        });

        it('should propagate event not found errors', async () => {
            service.update.mockImplementation(() => {
                throw new AppError(
                    404,
                    'EVENT_NOT_FOUND',
                    'Event not found'
                );
            });

            const response = await request(createTestApp())
                .put('/api/events/999')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                )
                .send({
                    name: 'Updated Event'
                });

            expect(response.status).toBe(404);

            expect(response.body.error.code)
                .toBe('EVENT_NOT_FOUND');
        });
    });

    describe('DELETE /api/events/:id', () => {
        it('should allow administrators to delete events', async () => {
            const response = await request(createTestApp())
                .delete('/api/events/1')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                );

            expect(response.status).toBe(204);
            expect(response.text).toBe('');

            expect(service.delete)
                .toHaveBeenCalledExactlyOnceWith(1);
        });

        it('should reject invalid event IDs', async () => {
            const response = await request(createTestApp())
                .delete('/api/events/0')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                );

            expect(response.status).toBe(400);

            expectNoServiceCalls();
        });

        it('should propagate event not found errors', async () => {
            service.delete.mockImplementation(() => {
                throw new AppError(
                    404,
                    'EVENT_NOT_FOUND',
                    'Event not found'
                );
            });

            const response = await request(createTestApp())
                .delete('/api/events/999')
                .set(
                    'Authorization',
                    'Bearer admin-token'
                );

            expect(response.status).toBe(404);

            expect(response.body.error.code)
                .toBe('EVENT_NOT_FOUND');
        });
    });
});
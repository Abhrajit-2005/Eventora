import express from 'express';
import request from 'supertest';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import type {
    ErrorRequestHandler,
    RequestHandler
} from 'express';

import {
    validateQuery,
    validateParams
} from '../../../src/middlewares/validation.middleware.js';

import {
    eventSearchSchema,
    eventIdParamsSchema
} from '../../../src/validators/event.validator.js';

import { AppError } from
    '../../../src/errors/app.error.js';

describe('Request validation middleware', () => {
    const handlerCalled = vi.fn();
    const errorReceived = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    function createTestApp() {
        const app = express();

        const queryHandler: RequestHandler = (req, res) => {
            handlerCalled();

            res.status(200).json({
                validatedQuery: res.locals.validatedQuery,
                originalQuery: req.query
            });
        };

        const paramsHandler: RequestHandler = (req, res) => {
            handlerCalled();

            res.status(200).json({
                validatedParams: res.locals.validatedParams,
                originalParams: req.params
            });
        };

        app.get(
            '/events/search',
            validateQuery(eventSearchSchema),
            queryHandler
        );

        app.get(
            '/events/:id',
            validateParams(eventIdParamsSchema),
            paramsHandler
        );

        const errorHandler: ErrorRequestHandler = (
            error,
            _req,
            res,
            _next
        ) => {
            errorReceived(error);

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

    describe('validateQuery', () => {
        it('should accept valid search query parameters', async () => {
            const response = await request(createTestApp())
                .get('/events/search')
                .query({
                    name: 'Music',
                    venue: 'Kolkata'
                });

            expect(response.status).toBe(200);

            expect(response.body.validatedQuery).toEqual({
                name: 'Music',
                venue: 'Kolkata'
            });

            expect(handlerCalled).toHaveBeenCalledTimes(1);

            expect(errorReceived).not.toHaveBeenCalled();
        });

        it('should convert numeric query parameters', async () => {
            const response = await request(createTestApp())
                .get('/events/search')
                .query({
                    minPricePaise: '100000',
                    maxPricePaise: '200000'
                });

            expect(response.status).toBe(200);

            expect(response.body.validatedQuery).toEqual({
                minPricePaise: 100000,
                maxPricePaise: 200000
            });
        });

        it('should preserve the original request query', async () => {
            const response = await request(createTestApp())
                .get('/events/search')
                .query({
                    maxPricePaise: '150000'
                });

            expect(response.status).toBe(200);

            expect(response.body.originalQuery).toEqual({
                maxPricePaise: '150000'
            });

            expect(response.body.validatedQuery).toEqual({
                maxPricePaise: 150000
            });
        });

        it('should support empty query parameters', async () => {
            const response = await request(createTestApp())
                .get('/events/search');

            expect(response.status).toBe(200);

            expect(response.body.validatedQuery).toEqual({});

            expect(handlerCalled).toHaveBeenCalledTimes(1);
        });

        it('should preserve zero-valued price filters', async () => {
            const response = await request(createTestApp())
                .get('/events/search?maxPricePaise=0');

            expect(response.status).toBe(200);

            expect(response.body.validatedQuery).toEqual({
                maxPricePaise: 0
            });
        });

        it('should transform date-only search boundaries', async () => {
            const response = await request(createTestApp())
                .get('/events/search')
                .query({
                    startDate: '2030-06-10',
                    endDate: '2030-06-20'
                });

            expect(response.status).toBe(200);

            expect(response.body.validatedQuery).toEqual({
                startDate: '2030-06-10T00:00:00.000Z',
                endDate: '2030-06-20T23:59:59.999Z'
            });
        });

        it.each([
            'maxPricePaise=abc',
            'maxPricePaise=-100',
            'maxPricePaise=',
            'minPricePaise=10.5',
            'startDate=2030-02-30',
            'name=Music&name=Sports',
            'unexpected=value'
        ])('should reject invalid query %s', async (query) => {
            const response = await request(createTestApp())
                .get(`/events/search?${query}`);

            expect(response.status).toBe(400);

            expect(response.body.error).toMatchObject({
                code: 'VALIDATION_ERROR',
                message: expect.any(String)
            });

            expect(handlerCalled).not.toHaveBeenCalled();

            expect(errorReceived).toHaveBeenCalledTimes(1);

            expect(errorReceived.mock.calls[0]?.[0])
                .toBeInstanceOf(AppError);
        });

        it('should include invalid field names in validation errors', async () => {
            const response = await request(createTestApp())
                .get('/events/search?maxPricePaise=abc');

            expect(response.status).toBe(400);

            expect(response.body.error.message)
                .toContain('maxPricePaise');
        });

        it('should not leak validated queries between requests', async () => {
            const app = createTestApp();

            const first = await request(app)
                .get('/events/search?name=Music');

            const second = await request(app)
                .get('/events/search');

            expect(first.status).toBe(200);
            expect(second.status).toBe(200);

            expect(first.body.validatedQuery).toEqual({
                name: 'Music'
            });

            expect(second.body.validatedQuery).toEqual({});
        });
    });

    describe('validateParams', () => {
        it('should validate and convert an event ID', async () => {
            const response = await request(createTestApp())
                .get('/events/123');

            expect(response.status).toBe(200);

            expect(response.body.validatedParams).toEqual({
                id: 123
            });

            expect(handlerCalled).toHaveBeenCalledTimes(1);

            expect(errorReceived).not.toHaveBeenCalled();
        });

        it('should preserve the original route parameters', async () => {
            const response = await request(createTestApp())
                .get('/events/123');

            expect(response.status).toBe(200);

            expect(response.body.originalParams).toEqual({
                id: '123'
            });

            expect(response.body.validatedParams).toEqual({
                id: 123
            });
        });

        it('should accept the minimum valid event ID', async () => {
            const response = await request(createTestApp())
                .get('/events/1');

            expect(response.status).toBe(200);

            expect(response.body.validatedParams).toEqual({
                id: 1
            });
        });

        it.each([
            '0',
            '-1',
            '1.5',
            'abc',
            '12abc',
            '1e3',
            '0xFF',
            '9007199254740992'
        ])('should reject invalid event ID %s', async (id) => {
            const response = await request(createTestApp())
                .get(`/events/${id}`);

            expect(response.status).toBe(400);

            expect(response.body.error).toMatchObject({
                code: 'VALIDATION_ERROR',
                message: expect.any(String)
            });

            expect(handlerCalled).not.toHaveBeenCalled();

            expect(errorReceived).toHaveBeenCalledTimes(1);

            expect(errorReceived.mock.calls[0]?.[0])
                .toBeInstanceOf(AppError);
        });

        it('should include the route parameter in validation errors', async () => {
            const response = await request(createTestApp())
                .get('/events/abc');

            expect(response.status).toBe(400);

            expect(response.body.error.message)
                .toContain('id');
        });
    });
});
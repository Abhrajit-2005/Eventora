import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    Request,
    Response,
} from 'express';

import {
    EventInventoryController,
} from '../../../src/controllers/event-inventory.controller.js';

import type {
    EventInventoryService,
} from '../../../src/services/event-inventory.service.js';

import type {
    Event,
} from '../../../src/models/event.model.js';

import { AppError } from '../../../src/errors/app.error.js';

describe('EventInventoryController', () => {
    type AuthenticatedRequest = Request & {
        auth?: {
            userId: number;
            role: string;
        };
    };

    const eventId = 10;

    const event: Event = {
        id: eventId,
        eventCode: 'EVT-001',
        name: 'Music Concert',
        venue: 'City Auditorium',
        category: 'concert',
        eventDateTime: '2030-06-01T18:00:00.000Z',
        ticketPricePaise: 50000,
        seatsAvailable: 150,
        createdAt: '2029-12-01T10:00:00.000Z',
        deletedAt: null,
    };

    const service = {
        addSeats:
            vi.fn<EventInventoryService['addSeats']>(),
    };

    const status = vi.fn();
    const json = vi.fn();
    const next = vi.fn();

    let request: AuthenticatedRequest;
    let response: Response;
    let controller: EventInventoryController;

    beforeEach(() => {
        vi.resetAllMocks();

        request = {
            auth: {
                userId: 1,
                role: 'admin',
            },

            params: {
                id: String(eventId),
            },

            body: {
                seats: 50,
            },
        } as unknown as Request;

        response = {
            status,
            json,

            locals: {
                validatedParams: {
                    id: eventId,
                },
            },
        } as unknown as Response;

        status.mockReturnValue(response);

        json.mockReturnValue(response);

        service.addSeats.mockReturnValue(event);

        controller = new EventInventoryController(
            service
        );
    });

    function expectNoResponse(): void {
        expect(status).not.toHaveBeenCalled();

        expect(json).not.toHaveBeenCalled();
    }

    function expectAuthorizationError(
        statusCode: number
    ): void {
        expect(next).toHaveBeenCalledTimes(1);

        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({
                statusCode,
            })
        );

        expect(service.addSeats)
            .not.toHaveBeenCalled();

        expectNoResponse();
    }

    it('should return 200 with the updated event', () => {
        controller.addSeats(
            request,
            response,
            next
        );

        expect(service.addSeats)
            .toHaveBeenCalledExactlyOnceWith(
                eventId,
                50,
            );

        expect(status)
            .toHaveBeenCalledWith(200);

        expect(json).toHaveBeenCalledWith({
            event,
        });

        expect(next).not.toHaveBeenCalled();
    });

    it('should use the validated event ID instead of the raw route parameter', () => {
        request.params.id = '999';

        response.locals.validatedParams = {
            id: eventId,
        };

        controller.addSeats(
            request,
            response,
            next
        );

        expect(service.addSeats)
            .toHaveBeenCalledExactlyOnceWith(
                eventId,
                50,
            );
    });

    it('should pass the requested seat quantity to the service', () => {
        request.body = {
            seats: 25,
        };

        controller.addSeats(
            request,
            response,
            next
        );

        expect(service.addSeats)
            .toHaveBeenCalledExactlyOnceWith(
                eventId,
                25,
            );
    });

    it('should reject requests without authentication', () => {
        delete request.auth;

        controller.addSeats(
            request,
            response,
            next
        );

        expectAuthorizationError(401);
    });

    it('should reject authenticated non-admin users', () => {
        request.auth = {
            ...request.auth!,
            role: 'customer',
        };

        controller.addSeats(
            request,
            response,
            next
        );

        expectAuthorizationError(403);
    });

    it('should forward event not found errors', () => {
        const error = new AppError(
            404,
            'EVENT_NOT_FOUND',
            'Event not found'
        );

        service.addSeats.mockImplementation(() => {
            throw error;
        });

        controller.addSeats(
            request,
            response,
            next
        );

        expect(next)
            .toHaveBeenCalledExactlyOnceWith(error);

        expectNoResponse();
    });

    it('should forward inventory overflow errors', () => {
        const error = new AppError(
            409,
            'SEAT_COUNT_OVERFLOW',
            'Available seats would exceed the supported range'
        );

        service.addSeats.mockImplementation(() => {
            throw error;
        });

        controller.addSeats(
            request,
            response,
            next
        );

        expect(next)
            .toHaveBeenCalledExactlyOnceWith(error);

        expectNoResponse();
    });

    it('should propagate unexpected database errors', () => {
        const error = new Error(
            'Database is locked'
        );

        service.addSeats.mockImplementation(() => {
            throw error;
        });

        controller.addSeats(
            request,
            response,
            next
        );

        expect(next)
            .toHaveBeenCalledExactlyOnceWith(error);

        expectNoResponse();
    });

    it('should not grant administrator privileges based on the request body', () => {
        request.auth = {
            ...request.auth!,
            role: 'customer',
        };

        request.body = {
            seats: 50,
            role: 'admin',
            userId: 1,
        };

        controller.addSeats(
            request,
            response,
            next
        );

        expectAuthorizationError(403);
    });
});

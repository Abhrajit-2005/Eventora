import { Router } from 'express';

import type { EventController } from
    '../controllers/event.controller.js';

import type { TokenService } from
    '../interfaces/token-service.js';

import { authenticate } from
    '../middlewares/auth.middleware.js';

import { requireRole } from
    '../middlewares/authorization.middleware.js';

import {
    validateBody,
    validateQuery,
    validateParams
} from '../middlewares/validation.middleware.js';

import {
    createEventSchema,
    updateEventSchema,
    eventSearchSchema,
    eventIdParamsSchema
} from '../validators/event.validator.js';

export function createEventRouter(
    eventController: EventController,
    tokenService: TokenService
): Router {
    const router = Router();

    router.use(authenticate(tokenService));

    router.post(
        '/',
        requireRole('admin'),
        validateBody(createEventSchema),
        eventController.create
    );

    router.get(
        '/',
        eventController.findUpcoming
    );

    router.get(
        '/search',
        validateQuery(eventSearchSchema),
        eventController.search
    );

    router.put(
        '/:id',
        requireRole('admin'),
        validateParams(eventIdParamsSchema),
        validateBody(updateEventSchema),
        eventController.update
    );

    router.delete(
        '/:id',
        requireRole('admin'),
        validateParams(eventIdParamsSchema),
        eventController.delete
    );

    return router;
}
import { Router } from 'express';

import type { EventController } from
    '../controllers/event.controller.js';

import type { TokenService } from
    '../interfaces/token-service.js';

export function createEventRouter(
    _eventController: EventController,
    _tokenService: TokenService
): Router {
    const router = Router();

    return router;
}
import type { RequestHandler } from 'express';

import type { EventService } from
    '../services/event.service.js';

type EventControllerService = Pick<
    EventService,
    | 'create'
    | 'findUpcoming'
    | 'search'
    | 'update'
    | 'delete'
>;

export class EventController {
    constructor(
        private readonly eventService: EventControllerService
    ) { }

    create: RequestHandler = (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };

    findUpcoming: RequestHandler = (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };

    search: RequestHandler = (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };

    update: RequestHandler = (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };

    delete: RequestHandler = (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };
}
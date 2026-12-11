import type { RequestHandler } from 'express';

import type { EventService } from
    '../services/event.service.js';

import type { CreateEventRequest } from
    '../services/event.service.js';

import type {
    EventSearchFilters,
    UpdateEventInput
} from '../models/event.model.js';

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

    create: RequestHandler = (req, res, next) => {
        try {
            const input = req.body as CreateEventRequest;

            const event = this.eventService.create(input);

            res.status(201).json({ event });
        } catch (error) {
            next(error);
        }
    };

    findUpcoming: RequestHandler = (_req, res, next) => {
        try {
            const events = this.eventService.findUpcoming();

            res.status(200).json({ events });
        } catch (error) {
            next(error);
        }
    };

    search: RequestHandler = (_req, res, next) => {
        try {
            const filters = res.locals
                .validatedQuery as EventSearchFilters;

            const events = this.eventService.search(filters);

            res.status(200).json({ events });
        } catch (error) {
            next(error);
        }
    };

    update: RequestHandler = (req, res, next) => {
        try {
            const { id } = res.locals.validatedParams as {
                id: number;
            };

            const input = req.body as UpdateEventInput;

            const event = this.eventService.update(
                id,
                input
            );

            res.status(200).json({ event });
        } catch (error) {
            next(error);
        }
    };

    delete: RequestHandler = (_req, res, next) => {
        try {
            const { id } = res.locals.validatedParams as {
                id: number;
            };

            this.eventService.delete(id);

            res.status(204).end();
        } catch (error) {
            next(error);
        }
    };
}
import type { RequestHandler } from 'express';

import type {
    EventInventoryService,
} from '../services/event-inventory.service.js';

import type {
    AddSeatsInput,
} from '../validators/booking.validator.js';

import { AppError } from '../errors/app.error.js';

export class EventInventoryController {
    constructor(
        private readonly inventoryService: Pick<
            EventInventoryService,
            'addSeats'
        >,
    ) { }

    addSeats: RequestHandler = (req, res, next) => {
        try {
            if (!req.auth) {
                throw new AppError(
                    401,
                    'UNAUTHENTICATED',
                    'Authentication required'
                );
            }

            if (req.auth.role !== 'admin') {
                throw new AppError(
                    403,
                    'FORBIDDEN',
                    'Administrator access required'
                );
            }

            const { id: eventId } =
                res.locals.validatedParams as {
                    id: number;
                };

            const { seats } =
                req.body as AddSeatsInput;

            const event =
                this.inventoryService.addSeats(
                    eventId,
                    seats,
                );

            res.status(200).json({ event });
        } catch (error) {
            next(error);
        }
    };
}

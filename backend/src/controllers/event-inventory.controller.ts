import type { RequestHandler } from 'express';

import type {
    EventInventoryService,
} from '../services/event-inventory.service.js';

export class EventInventoryController {
    constructor(
        _inventoryService: Pick<
            EventInventoryService,
            'addSeats'
        >,
    ) { }

    addSeats: RequestHandler = (_req, _res, _next) => {
        throw new Error('Not implemented');
    };
}
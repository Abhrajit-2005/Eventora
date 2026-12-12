import { Router } from 'express';

import type {
    BookingController,
} from '../controllers/booking.controller.js';

import type {
    EventInventoryController,
} from '../controllers/event-inventory.controller.js';

import type {
    TokenService,
} from '../interfaces/token-service.js';

export function createBookingRouter(
    _bookingController: BookingController,
    _inventoryController: EventInventoryController,
    _tokenService: TokenService,
): Router {
    return Router();
}
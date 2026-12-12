import { z } from 'zod';

import {
    eventIdParamsSchema,
} from './event.validator.js';

const positiveSafeIntegerSchema = z
    .number()
    .int()
    .min(1)
    .max(Number.MAX_SAFE_INTEGER);

export const bookTicketsSchema = z
    .object({
        tickets: positiveSafeIntegerSchema,
    })
    .strict();

export const addSeatsSchema = z
    .object({
        seats: positiveSafeIntegerSchema,
    })
    .strict();

export const bookingIdParamsSchema = eventIdParamsSchema;

export type BookTicketsInput = z.infer<
    typeof bookTicketsSchema
>;

export type AddSeatsInput = z.infer<
    typeof addSeatsSchema
>;

export type BookingIdParams = z.infer<
    typeof bookingIdParamsSchema
>;
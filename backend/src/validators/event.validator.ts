import { z } from 'zod';

const nonBlankStringSchema = z.string().trim().min(1);

const safeIntegerSchema = z
    .number()
    .int()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER);

function isValidDateParts(value: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
        return false;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));

    return date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day;
}

function isValidTimezoneTimestamp(value: string): boolean {
    const match =
        /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i
            .exec(value);

    if (!match || !isValidDateParts(match[1])) {
        return false;
    }

    const hour = Number(match[2]);
    const minute = Number(match[3]);
    const second = Number(match[4]);

    return hour <= 23 && minute <= 59 && second <= 59;
}

const eventDateTimeSchema = z
    .string()
    .refine(isValidTimezoneTimestamp, 'Invalid event date/time');

const dateOnlySchema = z
    .string()
    .refine(isValidDateParts, 'Invalid date');

const queryIntegerSchema = z
    .string()
    .regex(/^(?:0|[1-9]\d*)$/, 'Invalid integer')
    .transform(Number)
    .pipe(safeIntegerSchema);

export const createEventSchema = z.object({
    eventCode: nonBlankStringSchema,
    name: nonBlankStringSchema,
    venue: nonBlankStringSchema,
    category: nonBlankStringSchema,
    eventDateTime: eventDateTimeSchema,
    ticketPricePaise: safeIntegerSchema,
    seatsAvailable: safeIntegerSchema,
}).strict();

export const updateEventSchema = z.object({
    eventCode: nonBlankStringSchema.optional(),
    name: nonBlankStringSchema.optional(),
    venue: nonBlankStringSchema.optional(),
    category: nonBlankStringSchema.optional(),
    eventDateTime: eventDateTimeSchema.optional(),
    ticketPricePaise: safeIntegerSchema.optional(),
}).strict();

const startDateSchema = z.union([
    dateOnlySchema.transform((date) => `${date}T00:00:00.000Z`),
    eventDateTimeSchema,
]);

const endDateSchema = z.union([
    dateOnlySchema.transform((date) => `${date}T23:59:59.999Z`),
    eventDateTimeSchema,
]);

export const eventSearchSchema = z.object({
    name: nonBlankStringSchema.optional(),
    venue: nonBlankStringSchema.optional(),
    category: nonBlankStringSchema.optional(),
    startDate: startDateSchema.optional(),
    endDate: endDateSchema.optional(),
    minPricePaise: queryIntegerSchema.optional(),
    maxPricePaise: queryIntegerSchema.optional(),
}).strict();

export const eventIdParamsSchema = z.object({
    id: z
        .string()
        .regex(/^[1-9]\d*$/, 'Invalid event ID')
        .transform(Number)
        .pipe(safeIntegerSchema),
}).strict();
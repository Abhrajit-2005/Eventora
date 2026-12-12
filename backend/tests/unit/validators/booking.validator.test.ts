import {
    describe,
    expect,
    it,
} from 'vitest';

import {
    bookTicketsSchema,
    addSeatsSchema,
    bookingIdParamsSchema,
} from '../../../src/validators/booking.validator.js';

describe('Booking request validators', () => {
    describe('bookTicketsSchema', () => {
        it.each([
            1,
            2,
            100,
            Number.MAX_SAFE_INTEGER,
        ])('should accept valid ticket count: %s', tickets => {
            const result = bookTicketsSchema.safeParse({
                tickets,
            });

            expect(result.success).toBe(true);

            if (result.success) {
                expect(result.data).toEqual({ tickets });
            }
        });

        it.each([
            0,
            -1,
            1.5,
            NaN,
            Infinity,
            -Infinity,
            Number.MAX_SAFE_INTEGER + 1,
            '2',
            '',
            true,
            false,
            null,
            undefined,
            [],
            {},
        ])('should reject invalid ticket count: %s', tickets => {
            expect(
                bookTicketsSchema.safeParse({ tickets }).success
            ).toBe(false);
        });

        it('should reject a missing ticket count', () => {
            expect(
                bookTicketsSchema.safeParse({}).success
            ).toBe(false);
        });

        it.each([
            null,
            undefined,
            [],
            'invalid body',
            2,
        ])('should reject invalid request body: %s', body => {
            expect(
                bookTicketsSchema.safeParse(body).success
            ).toBe(false);
        });

        it.each([
            { userId: 5 },
            { eventId: 10 },
            { totalPricePaise: 100 },
            { ticketPricePaise: 50 },
            { status: 'confirmed' },
            { bookedAt: '2030-01-01T10:00:00.000Z' },
            { role: 'admin' },
            { id: 100 },
            { seats: 10 },
            { unknown: 'value' },
        ])('should reject prohibited properties: %j', extra => {
            const result = bookTicketsSchema.safeParse({
                tickets: 2,
                ...extra,
            });

            expect(result.success).toBe(false);
        });
    });

    describe('addSeatsSchema', () => {
        it.each([
            1,
            50,
            1000,
            Number.MAX_SAFE_INTEGER,
        ])('should accept valid seat count: %s', seats => {
            const result = addSeatsSchema.safeParse({
                seats,
            });

            expect(result.success).toBe(true);

            if (result.success) {
                expect(result.data).toEqual({ seats });
            }
        });

        it.each([
            0,
            -1,
            1.5,
            NaN,
            Infinity,
            -Infinity,
            Number.MAX_SAFE_INTEGER + 1,
            '50',
            '',
            true,
            false,
            null,
            undefined,
            [],
            {},
        ])('should reject invalid seat count: %s', seats => {
            expect(
                addSeatsSchema.safeParse({ seats }).success
            ).toBe(false);
        });

        it('should reject a missing seat count', () => {
            expect(
                addSeatsSchema.safeParse({}).success
            ).toBe(false);
        });

        it.each([
            null,
            undefined,
            [],
            'invalid body',
            50,
        ])('should reject invalid request body: %s', body => {
            expect(
                addSeatsSchema.safeParse(body).success
            ).toBe(false);
        });

        it.each([
            { userId: 5 },
            { eventId: 10 },
            { role: 'admin' },
            { tickets: 2 },
            { seatsAvailable: 100 },
            { ticketPricePaise: 50000 },
            { status: 'confirmed' },
            { unknown: 'value' },
        ])('should reject unknown properties: %j', extra => {
            expect(
                addSeatsSchema.safeParse({
                    seats: 50,
                    ...extra,
                }).success
            ).toBe(false);
        });
    });

    describe('bookingIdParamsSchema', () => {
        it.each([
            ['1', 1],
            ['100', 100],
            [
                String(Number.MAX_SAFE_INTEGER),
                Number.MAX_SAFE_INTEGER,
            ],
        ])('should transform valid ID %s into %s', (id, expected) => {
            const result = bookingIdParamsSchema.safeParse({
                id,
            });

            expect(result.success).toBe(true);

            if (result.success) {
                expect(result.data).toEqual({
                    id: expected,
                });
            }
        });

        it.each([
            '0',
            '-1',
            '1.5',
            'abc',
            '1abc',
            '',
            ' ',
            'Infinity',
            'NaN',
            '1e3',
            '0x10',
            '0b10',
            String(Number.MAX_SAFE_INTEGER + 1),
            null,
            undefined,
            [],
            {},
            true,
        ])('should reject invalid booking ID: %s', id => {
            expect(
                bookingIdParamsSchema.safeParse({ id }).success
            ).toBe(false);
        });

        it('should reject a missing booking ID', () => {
            expect(
                bookingIdParamsSchema.safeParse({}).success
            ).toBe(false);
        });

        it('should reject additional route parameters', () => {
            expect(
                bookingIdParamsSchema.safeParse({
                    id: '100',
                    userId: '2',
                }).success
            ).toBe(false);
        });
    });
});

import {
    describe,
    expect,
    it
} from 'vitest';

import {
    createEventSchema,
    updateEventSchema,
    eventSearchSchema,
    eventIdParamsSchema
} from '../../../src/validators/event.validator.ts';

const validEvent = {
    eventCode: 'EVT001',
    name: 'Rock Music Festival',
    venue: 'Kolkata',
    category: 'Music',
    eventDateTime: '2030-06-15T18:00:00.000Z',
    ticketPricePaise: 150000,
    seatsAvailable: 100
};

describe('createEventSchema', () => {
    it('should accept valid event details', () => {
        const result = createEventSchema.safeParse(
            validEvent
        );

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual(validEvent);
        }
    });

    it.each(Object.keys(validEvent))(
        'should reject missing field %s',
        (field) => {
            const input: Record<string, unknown> = {
                ...validEvent
            };

            delete input[field];

            expect(
                createEventSchema.safeParse(input).success
            ).toBe(false);
        }
    );

    it.each([
        'eventCode',
        'name',
        'venue',
        'category'
    ])('should reject blank %s', (field) => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                [field]: '   '
            }).success
        ).toBe(false);
    });

    it.each([
        'eventCode',
        'name',
        'venue',
        'category'
    ])('should reject non-string %s', (field) => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                [field]: 123
            }).success
        ).toBe(false);
    });

    it.each([
        '',
        'invalid-date',
        '2030-06-15',
        '2030-06-15T18:00:00',
        '2030-02-30T18:00:00.000Z',
        '2030-13-01T18:00:00.000Z',
        '2030-06-15T25:00:00.000Z',
        '2031-02-29T18:00:00.000Z'
    ])('should reject invalid datetime %s', (date) => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                eventDateTime: date
            }).success
        ).toBe(false);
    });

    it.each([
        '2030-06-15T18:00:00Z',
        '2030-06-15T18:00:00+05:30',
        '2030-06-15T18:00:00-04:00',
        '2032-02-29T18:00:00.000Z'
    ])('should accept valid datetime %s', (date) => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                eventDateTime: date
            }).success
        ).toBe(true);
    });

    describe.each([
        'ticketPricePaise',
        'seatsAvailable'
    ])('%s validation', (field) => {
        it.each([
            -1,
            1.5,
            NaN,
            Infinity,
            Number.MAX_SAFE_INTEGER + 1,
            '100',
            null
        ])('should reject invalid value %s', (value) => {
            expect(
                createEventSchema.safeParse({
                    ...validEvent,
                    [field]: value
                }).success
            ).toBe(false);
        });
    });

    it('should accept zero ticket price', () => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                ticketPricePaise: 0
            }).success
        ).toBe(true);
    });

    it('should accept zero available seats', () => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                seatsAvailable: 0
            }).success
        ).toBe(true);
    });

    it.each([
        { id: 999 },
        { createdAt: '2030-01-01T00:00:00.000Z' },
        { deletedAt: null },
        { role: 'admin' },
        { unexpected: true }
    ])('should reject unexpected fields %j', (extra) => {
        expect(
            createEventSchema.safeParse({
                ...validEvent,
                ...extra
            }).success
        ).toBe(false);
    });
});

describe('updateEventSchema', () => {
    it('should accept a partial update', () => {
        const input = {
            name: 'Updated Music Festival'
        };

        const result = updateEventSchema.safeParse(input);

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual(input);
        }
    });

    it('should accept all permitted update fields', () => {
        const input = {
            eventCode: 'EVT002',
            name: 'Updated Festival',
            venue: 'Mumbai',
            category: 'Entertainment',
            eventDateTime: '2030-07-15T18:00:00.000Z',
            ticketPricePaise: 200000
        };

        expect(
            updateEventSchema.safeParse(input).success
        ).toBe(true);
    });

    it('should accept an empty update', () => {
        expect(
            updateEventSchema.safeParse({}).success
        ).toBe(true);
    });

    it.each([
        'eventCode',
        'name',
        'venue',
        'category'
    ])('should reject blank updated %s', (field) => {
        expect(
            updateEventSchema.safeParse({
                [field]: '   '
            }).success
        ).toBe(false);
    });

    it.each([
        -100,
        10.5,
        NaN,
        Infinity,
        Number.MAX_SAFE_INTEGER + 1,
        '100'
    ])('should reject invalid updated price %s', (price) => {
        expect(
            updateEventSchema.safeParse({
                ticketPricePaise: price
            }).success
        ).toBe(false);
    });

    it('should accept zero ticket price', () => {
        expect(
            updateEventSchema.safeParse({
                ticketPricePaise: 0
            }).success
        ).toBe(true);
    });

    it.each([
        'invalid-date',
        '2030-02-30T18:00:00.000Z',
        '2030-06-15T18:00:00'
    ])('should reject invalid updated date %s', (date) => {
        expect(
            updateEventSchema.safeParse({
                eventDateTime: date
            }).success
        ).toBe(false);
    });

    it.each([
        { id: 999 },
        { seatsAvailable: 500 },
        { createdAt: '2030-01-01T00:00:00.000Z' },
        { deletedAt: null },
        { unexpected: true }
    ])('should reject prohibited fields %j', (input) => {
        expect(
            updateEventSchema.safeParse(input).success
        ).toBe(false);
    });

    it('should reject mixed valid and prohibited fields', () => {
        expect(
            updateEventSchema.safeParse({
                name: 'Updated Event',
                seatsAvailable: 500
            }).success
        ).toBe(false);
    });
});

describe('eventSearchSchema', () => {
    it('should accept empty search filters', () => {
        const result = eventSearchSchema.safeParse({});

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual({});
        }
    });

    it('should accept string search filters', () => {
        const input = {
            name: 'Music',
            venue: 'Kolkata',
            category: 'Music'
        };

        const result = eventSearchSchema.safeParse(input);

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual(input);
        }
    });

    it('should convert price strings to integers', () => {
        const result = eventSearchSchema.safeParse({
            minPricePaise: '100000',
            maxPricePaise: '200000'
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual({
                minPricePaise: 100000,
                maxPricePaise: 200000
            });
        }
    });

    it('should preserve zero-valued price filters', () => {
        const result = eventSearchSchema.safeParse({
            minPricePaise: '0',
            maxPricePaise: '0'
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual({
                minPricePaise: 0,
                maxPricePaise: 0
            });
        }
    });

    describe.each([
        'minPricePaise',
        'maxPricePaise'
    ])('%s validation', (field) => {
        it.each([
            '',
            '   ',
            '-100',
            '10.5',
            'abc',
            'NaN',
            'Infinity',
            '1e5',
            '0xFF',
            '9007199254740992',
            ['100', '200'],
            null
        ])('should reject invalid query value %j', (value) => {
            expect(
                eventSearchSchema.safeParse({
                    [field]: value
                }).success
            ).toBe(false);
        });
    });

    it.each([
        'name',
        'venue',
        'category'
    ])('should reject blank filter %s', (field) => {
        expect(
            eventSearchSchema.safeParse({
                [field]: '   '
            }).success
        ).toBe(false);
    });

    it.each([
        'name',
        'venue',
        'category',
        'startDate',
        'endDate'
    ])('should reject repeated query parameter %s', (field) => {
        expect(
            eventSearchSchema.safeParse({
                [field]: ['first', 'second']
            }).success
        ).toBe(false);
    });

    it('should convert date-only start boundaries', () => {
        const result = eventSearchSchema.safeParse({
            startDate: '2030-06-10'
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data.startDate)
                .toBe('2030-06-10T00:00:00.000Z');
        }
    });

    it('should convert date-only end boundaries', () => {
        const result = eventSearchSchema.safeParse({
            endDate: '2030-06-20'
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data.endDate)
                .toBe('2030-06-20T23:59:59.999Z');
        }
    });

    it('should preserve valid timezone-aware timestamps', () => {
        const input = {
            startDate: '2030-06-10T10:00:00+05:30',
            endDate: '2030-06-20T18:00:00+05:30'
        };

        const result = eventSearchSchema.safeParse(input);

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual(input);
        }
    });

    describe.each([
        'startDate',
        'endDate'
    ])('%s validation', (field) => {
        it.each([
            '',
            'invalid-date',
            '2030-02-30',
            '2031-02-29',
            '2030-13-01',
            '2030-06-15T18:00:00'
        ])('should reject invalid date %s', (date) => {
            expect(
                eventSearchSchema.safeParse({
                    [field]: date
                }).success
            ).toBe(false);
        });
    });

    it('should accept valid leap-year dates', () => {
        expect(
            eventSearchSchema.safeParse({
                startDate: '2032-02-29'
            }).success
        ).toBe(true);
    });

    it('should reject unknown search parameters', () => {
        expect(
            eventSearchSchema.safeParse({
                name: 'Music',
                unknown: 'value'
            }).success
        ).toBe(false);
    });
});

describe('eventIdParamsSchema', () => {
    it('should convert a valid event ID to an integer', () => {
        const result = eventIdParamsSchema.safeParse({
            id: '123'
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data).toEqual({
                id: 123
            });
        }
    });

    it('should accept the minimum valid event ID', () => {
        const result = eventIdParamsSchema.safeParse({
            id: '1'
        });

        expect(result.success).toBe(true);
    });

    it.each([
        '',
        '0',
        '-1',
        '1.5',
        'abc',
        '12abc',
        'NaN',
        'Infinity',
        '1e3',
        '0xFF',
        '9007199254740992',
        '   '
    ])('should reject invalid event ID %s', (id) => {
        expect(
            eventIdParamsSchema.safeParse({ id }).success
        ).toBe(false);
    });

    it('should reject a missing event ID', () => {
        expect(
            eventIdParamsSchema.safeParse({}).success
        ).toBe(false);
    });

    it('should reject unexpected route parameters', () => {
        expect(
            eventIdParamsSchema.safeParse({
                id: '1',
                other: 'value'
            }).success
        ).toBe(false);
    });
});
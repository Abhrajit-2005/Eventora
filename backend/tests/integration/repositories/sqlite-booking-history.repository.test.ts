import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { openDatabase } from '../../../src/database/connection.js';

import { initializeDatabase } from '../../../src/database/initialize.js';

import {
    SqliteBookingRepository,
} from '../../../src/repositories/sqlite-booking.repository.js';

import { createTestDatabase } from '../../helpers/testDatabase.js';

import type {
    BookingStatus,
} from '../../../src/models/booking.model.js';

describe('SqliteBookingRepository - booking history', () => {
    let database: ReturnType<typeof openDatabase>;
    let repository: SqliteBookingRepository;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const createdAt = '2029-12-01T10:00:00.000Z';
    const bookedAt = '2030-01-01T10:00:00.000Z';

    function insertBooking(
        id: number,
        userId: number,
        eventId: number = 1,
        status: BookingStatus = 'confirmed',
        time: string = bookedAt,
    ): void {
        database.prepare(`
            INSERT INTO bookings (
                id,
                user_id,
                event_id,
                tickets,
                total_price_paise,
                booked_at,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
            id,
            userId,
            eventId,
            2,
            100000,
            time,
            status,
        );
    }

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(
            testDatabase.databasePath
        );

        initializeDatabase(database);

        repository = new SqliteBookingRepository(database);

        const insertUser = database.prepare(`
            INSERT INTO users (
                id,
                name,
                email,
                password_hash,
                role,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `);

        insertUser.run(
            1,
            'Alice',
            'alice@example.com',
            'test-password-hash',
            'customer',
            createdAt,
        );

        insertUser.run(
            2,
            'Bob',
            'bob@example.com',
            'test-password-hash',
            'customer',
            createdAt,
        );

        const insertEvent = database.prepare(`
            INSERT INTO events (
                id,
                event_code,
                name,
                venue,
                category,
                event_date_time,
                ticket_price_paise,
                seats_available,
                created_at,
                deleted_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insertEvent.run(
            1,
            'EVT-001',
            'Music Concert',
            'City Auditorium',
            'concert',
            '2030-06-01T18:00:00.000Z',
            50000,
            10,
            createdAt,
            null,
        );

        insertEvent.run(
            2,
            'EVT-002',
            'Historical Concert',
            'City Hall',
            'concert',
            '2020-06-01T18:00:00.000Z',
            50000,
            10,
            '2019-12-01T10:00:00.000Z',
            '2020-05-01T10:00:00.000Z',
        );
    });

    afterEach(() => {
        try {
            database.close();
        } finally {
            testDatabase.cleanup();
        }
    });

    it('should return booking details with nested event information', () => {
        insertBooking(100, 1);

        const bookings =
            repository.findDetailsByUserId(1);

        expect(bookings).toEqual([
            {
                id: 100,
                userId: 1,
                eventId: 1,
                tickets: 2,
                totalPricePaise: 100000,
                bookedAt,
                status: 'confirmed',
                event: {
                    id: 1,
                    eventCode: 'EVT-001',
                    name: 'Music Concert',
                    venue: 'City Auditorium',
                    category: 'concert',
                    eventDateTime:
                        '2030-06-01T18:00:00.000Z',
                    deletedAt: null,
                },
            },
        ]);
    });

    it('should return only bookings belonging to the requested user', () => {
        insertBooking(100, 1);
        insertBooking(101, 2);
        insertBooking(102, 1);

        const bookings =
            repository.findDetailsByUserId(1);

        expect(bookings.map(booking => booking.id))
            .toEqual([102, 100]);

        expect(
            bookings.every(booking => booking.userId === 1)
        ).toBe(true);
    });

    it('should return an empty array when the user has no bookings', () => {
        insertBooking(100, 1);

        expect(
            repository.findDetailsByUserId(2)
        ).toEqual([]);
    });

    it('should return bookings in deterministic newest-first order', () => {
        insertBooking(
            100,
            1,
            1,
            'confirmed',
            '2030-01-02T10:00:00.000Z',
        );

        insertBooking(
            101,
            1,
            1,
            'confirmed',
            '2030-01-01T10:00:00.000Z',
        );

        insertBooking(
            102,
            1,
            1,
            'confirmed',
            '2030-01-02T10:00:00.000Z',
        );

        const bookings =
            repository.findDetailsByUserId(1);

        expect(
            bookings.map(booking => booking.id)
        ).toEqual([102, 100, 101]);
    });

    it('should include confirmed and cancelled bookings for historical events', () => {
        insertBooking(100, 1);

        insertBooking(
            101,
            1,
            2,
            'cancelled',
            '2020-01-01T10:00:00.000Z',
        );

        insertBooking(
            102,
            1,
            2,
            'confirmed',
            '2020-01-02T10:00:00.000Z',
        );

        const bookings =
            repository.findDetailsByUserId(1);

        expect(bookings).toHaveLength(3);

        expect(bookings).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 100,
                    status: 'confirmed',
                }),
                expect.objectContaining({
                    id: 101,
                    status: 'cancelled',
                    event: expect.objectContaining({
                        id: 2,
                        name: 'Historical Concert',
                        eventDateTime:
                            '2020-06-01T18:00:00.000Z',
                        deletedAt:
                            '2020-05-01T10:00:00.000Z',
                    }),
                }),
                expect.objectContaining({
                    id: 102,
                    status: 'confirmed',
                    event: expect.objectContaining({
                        id: 2,
                        deletedAt:
                            '2020-05-01T10:00:00.000Z',
                    }),
                }),
            ])
        );
    });

    it('should preserve historical booking totals after an event price change', () => {
        insertBooking(100, 1);

        database.prepare(`
            UPDATE events
            SET ticket_price_paise = ?
            WHERE id = ?
        `).run(80000, 1);

        const bookings =
            repository.findDetailsByUserId(1);

        expect(bookings).toHaveLength(1);

        expect(bookings[0]).toMatchObject({
            tickets: 2,
            totalPricePaise: 100000,
        });
    });
});

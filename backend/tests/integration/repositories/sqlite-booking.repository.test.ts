import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import type { DatabaseSync } from 'node:sqlite';

import { openDatabase } from '../../../src/database/connection.js';
import { initializeDatabase } from '../../../src/database/initialize.js';

import { SqliteBookingRepository } from '../../../src/repositories/sqlite-booking.repository.js';

import type {
    CreateBookingInput,
} from '../../../src/models/booking.model.js';

import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SqliteBookingRepository', () => {
    let database: DatabaseSync;
    let repository: SqliteBookingRepository;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const createdAt = '2030-01-01T10:00:00.000Z';

    const bookingInput: CreateBookingInput = {
        userId: 1,
        eventId: 1,
        tickets: 2,
        totalPricePaise: 100000,
        bookedAt: createdAt,
    };

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(testDatabase.databasePath);

        initializeDatabase(database);

        database.prepare(`
            INSERT INTO users (
                id,
                name,
                email,
                password_hash,
                role,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            1,
            'Alice',
            'alice@example.com',
            'test-password-hash',
            'customer',
            createdAt,
        );

        database.prepare(`
            INSERT INTO users (
                id,
                name,
                email,
                password_hash,
                role,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            2,
            'Bob',
            'bob@example.com',
            'test-password-hash',
            'customer',
            createdAt,
        );

        database.prepare(`
            INSERT INTO events (
                id,
                event_code,
                name,
                venue,
                category,
                event_date_time,
                ticket_price_paise,
                seats_available,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            1,
            'EVT-001',
            'Music Concert',
            'City Auditorium',
            'concert',
            '2030-06-01T18:00:00.000Z',
            50000,
            100,
            createdAt,
        );

        repository = new SqliteBookingRepository(database);
    });

    afterEach(() => {
        try {
            database.close();
        } finally {
            testDatabase.cleanup();
        }
    });

    describe('create', () => {
        it('should create a confirmed booking', () => {
            const booking = repository.create(bookingInput);

            expect(booking).toEqual({
                id: expect.any(Number),
                ...bookingInput,
                status: 'confirmed',
            });
        });

        it('should persist the booking in the database', () => {
            const booking = repository.create(bookingInput);

            const row = database.prepare(`
                SELECT *
                FROM bookings
                WHERE id = ?
            `).get(booking.id);

            expect(row).toMatchObject({
                id: booking.id,
                user_id: bookingInput.userId,
                event_id: bookingInput.eventId,
                tickets: bookingInput.tickets,
                total_price_paise: bookingInput.totalPricePaise,
                booked_at: bookingInput.bookedAt,
                status: 'confirmed',
            });
        });

        it('should preserve bookings across database connections', () => {
            const booking = repository.create(bookingInput);

            const secondDatabase = openDatabase(
                testDatabase.databasePath,
            );

            try {
                const secondRepository =
                    new SqliteBookingRepository(secondDatabase);

                expect(
                    secondRepository.findById(booking.id),
                ).toEqual(booking);
            } finally {
                secondDatabase.close();
            }
        });
    });

    describe('findById', () => {
        it('should return an existing booking', () => {
            const booking = repository.create(bookingInput);

            expect(
                repository.findById(booking.id),
            ).toEqual(booking);
        });

        it('should return null for an unknown booking', () => {
            expect(repository.findById(999)).toBeNull();
        });
    });

    describe('findByUserId', () => {
        it('should return only bookings belonging to the user', () => {
            const first = repository.create(bookingInput);

            const second = repository.create({
                ...bookingInput,
                tickets: 3,
                totalPricePaise: 150000,
            });

            repository.create({
                ...bookingInput,
                userId: 2,
            });

            const bookings = repository.findByUserId(1);

            expect(bookings).toHaveLength(2);

            expect(bookings).toEqual(
                expect.arrayContaining([first, second]),
            );

            expect(
                bookings.every(booking => booking.userId === 1),
            ).toBe(true);
        });

        it('should return an empty array when the user has no bookings', () => {
            expect(repository.findByUserId(2)).toEqual([]);
        });

        it('should return bookings in deterministic newest-first order', () => {
            const first = repository.create(bookingInput);

            const second = repository.create({
                ...bookingInput,
                bookedAt: '2030-01-02T10:00:00.000Z',
            });

            const third = repository.create({
                ...bookingInput,
                bookedAt: '2030-01-02T10:00:00.000Z',
            });

            expect(
                repository.findByUserId(1).map(booking => booking.id),
            ).toEqual([
                third.id,
                second.id,
                first.id,
            ]);
        });
    });

    describe('cancel', () => {
        it('should change a confirmed booking to cancelled', () => {
            const booking = repository.create(bookingInput);

            expect(repository.cancel(booking.id)).toBe(true);

            expect(repository.findById(booking.id)).toEqual({
                ...booking,
                status: 'cancelled',
            });
        });

        it('should reject repeated cancellation', () => {
            const booking = repository.create(bookingInput);

            expect(repository.cancel(booking.id)).toBe(true);

            expect(repository.cancel(booking.id)).toBe(false);
        });

        it('should return false when the booking does not exist', () => {
            expect(repository.cancel(999)).toBe(false);
        });

        it('should retain cancelled bookings in user history', () => {
            const booking = repository.create(bookingInput);

            repository.cancel(booking.id);

            expect(repository.findByUserId(1)).toEqual([
                {
                    ...booking,
                    status: 'cancelled',
                },
            ]);
        });
    });
});

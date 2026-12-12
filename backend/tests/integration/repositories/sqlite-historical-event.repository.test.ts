import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { openDatabase } from '../../../src/database/connection.js';
import { initializeDatabase } from '../../../src/database/initialize.js';

import { SqliteEventRepository } from '../../../src/repositories/sqlite-event.repository.js';

import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SqliteEventRepository historical operations', () => {
    let database: ReturnType<typeof openDatabase>;
    let repository: SqliteEventRepository;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const createdAt = '2030-01-01T10:00:00.000Z';
    const eventDateTime = '2030-06-01T18:00:00.000Z';
    const deletedAt = '2030-02-01T10:00:00.000Z';

    function getAvailableSeats(id: number): number {
        const row = database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(id);

        return Number(row?.seats_available);
    }

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(
            testDatabase.databasePath
        );

        initializeDatabase(database);

        repository = new SqliteEventRepository(database);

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
            eventDateTime,
            50000,
            10,
            createdAt,
        );
    });

    afterEach(() => {
        try {
            database.close();
        } finally {
            testDatabase.cleanup();
        }
    });

    describe('findByIdIncludingDeleted', () => {
        it('should retrieve an active event', () => {
            const event =
                repository.findByIdIncludingDeleted(1);

            expect(event).toMatchObject({
                id: 1,
                eventCode: 'EVT-001',
                eventDateTime,
                seatsAvailable: 10,
            });
        });

        it('should retrieve a soft-deleted event', () => {
            expect(
                repository.softDelete(1, deletedAt)
            ).toBe(true);

            const event =
                repository.findByIdIncludingDeleted(1);

            expect(event).toMatchObject({
                id: 1,
                eventCode: 'EVT-001',
                eventDateTime,
                seatsAvailable: 10,
            });
        });

        it('should return null for a nonexistent event', () => {
            expect(
                repository.findByIdIncludingDeleted(999)
            ).toBeNull();
        });
    });

    describe('restoreSeatsForCancellation', () => {
        it('should restore seats to an active event', () => {
            expect(
                repository.restoreSeatsForCancellation(1, 5)
            ).toBe(true);

            expect(getAvailableSeats(1)).toBe(15);
        });

        it('should restore seats to a soft-deleted event', () => {
            expect(
                repository.softDelete(1, deletedAt)
            ).toBe(true);

            expect(
                repository.restoreSeatsForCancellation(1, 5)
            ).toBe(true);

            expect(getAvailableSeats(1)).toBe(15);
        });

        it('should return false for a nonexistent event', () => {
            expect(
                repository.restoreSeatsForCancellation(999, 5)
            ).toBe(false);

            expect(getAvailableSeats(1)).toBe(10);
        });

        it('should prevent available seat overflow', () => {
            database.prepare(`
                UPDATE events
                SET seats_available = ?
                WHERE id = ?
            `).run(Number.MAX_SAFE_INTEGER - 2, 1);

            expect(
                repository.restoreSeatsForCancellation(1, 3)
            ).toBe(false);

            expect(getAvailableSeats(1)).toBe(
                Number.MAX_SAFE_INTEGER - 2
            );
        });

        it('should restore seats up to the maximum safe integer', () => {
            database.prepare(`
                UPDATE events
                SET seats_available = ?
                WHERE id = ?
            `).run(Number.MAX_SAFE_INTEGER - 2, 1);

            expect(
                repository.restoreSeatsForCancellation(1, 2)
            ).toBe(true);

            expect(getAvailableSeats(1)).toBe(
                Number.MAX_SAFE_INTEGER
            );
        });

        it.each([
            0,
            -1,
            1.5,
            Number.MAX_SAFE_INTEGER + 1,
            Infinity,
            NaN,
        ])('should reject invalid seat count: %s', (seats) => {
            expect(
                repository.restoreSeatsForCancellation(1, seats)
            ).toBe(false);

            expect(getAvailableSeats(1)).toBe(10);
        });
    });

    describe('existing soft-delete protections', () => {
        it('should continue rejecting normal seat changes for deleted events', () => {
            expect(
                repository.softDelete(1, deletedAt)
            ).toBe(true);

            expect(
                repository.increaseAvailableSeats(1, 5)
            ).toBe(false);

            expect(
                repository.decreaseAvailableSeats(1, 5)
            ).toBe(false);

            expect(getAvailableSeats(1)).toBe(10);
        });
    });
});

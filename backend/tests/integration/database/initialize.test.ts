import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest';

import type { DatabaseSync } from 'node:sqlite';

import { openDatabase } from '../../../src/database/connection.js';
import { initializeDatabase } from '../../../src/database/initialize.js';
import { createUsersTableSql } from '../../../src/database/migrations/001-create-users.js';
import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('Database schema initialization', () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const createdAt = '2026-12-11T10:00:00.000Z';
    const eventDate = '2030-01-01T18:00:00.000Z';

    beforeEach(() => {
        testDatabase = createTestDatabase();
    });

    afterEach(() => {
        testDatabase?.cleanup();
    });

    function withDatabase(
        callback: (database: DatabaseSync) => void
    ): void {
        const database = openDatabase(testDatabase.databasePath);

        try {
            callback(database);
        } finally {
            database.close();
        }
    }

    function getVersion(database: DatabaseSync) {
        return database
            .prepare('PRAGMA user_version')
            .get()?.user_version;
    }

    function getTable(database: DatabaseSync, name: string) {
        return database.prepare(`
      SELECT name
      FROM sqlite_master
      WHERE type = 'table' AND name = ?
    `).get(name);
    }

    function insertUser(
        database: DatabaseSync,
        email: string = 'user@example.com',
        role: string = 'customer'
    ): number {
        const result = database.prepare(`
      INSERT INTO users (
        name,
        email,
        password_hash,
        role,
        created_at
      )
      VALUES (?, ?, ?, ?, ?)
    `).run(
            'Test User',
            email,
            'test-password-hash',
            role,
            createdAt
        );

        return Number(result.lastInsertRowid);
    }

    function insertEvent(
        database: DatabaseSync,
        code: string = 'EVT001',
        price: number = 10000,
        seats: number = 20
    ): number {
        const result = database.prepare(`
      INSERT INTO events (
        event_code,
        name,
        venue,
        category,
        event_date_time,
        ticket_price_paise,
        seats_available,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
            code,
            'Music Concert',
            'Test Venue',
            'concert',
            eventDate,
            price,
            seats,
            createdAt
        );

        return Number(result.lastInsertRowid);
    }

    function insertBooking(
        database: DatabaseSync,
        userId: number,
        eventId: number,
        tickets: number = 2,
        totalPrice: number = 20000,
        status: string = 'confirmed'
    ): number {
        const result = database.prepare(`
      INSERT INTO bookings (
        user_id,
        event_id,
        tickets,
        total_price_paise,
        booked_at,
        status
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
            userId,
            eventId,
            tickets,
            totalPrice,
            createdAt,
            status
        );

        return Number(result.lastInsertRowid);
    }

    function seedBookingReferences(database: DatabaseSync) {
        const userId = insertUser(database);
        const eventId = insertEvent(database);

        return { userId, eventId };
    }

    function createVersionOneDatabase(database: DatabaseSync): void {
        database.exec(createUsersTableSql);
        database.exec('PRAGMA user_version = 1');
    }

    // Migration initialization tests

    it('should create the users table', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(getTable(database, 'users')).toEqual({
                name: 'users',
            });
        });
    });

    it('should update the database schema version to 3', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(getVersion(database)).toBe(3);
        });
    });

    it('should preserve existing users when initialized again', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            insertUser(database);
        });

        withDatabase((database) => {
            initializeDatabase(database);

            const users = database.prepare(`
        SELECT email, role
        FROM users
      `).all();

            expect(users).toEqual([
                {
                    email: 'user@example.com',
                    role: 'customer',
                },
            ]);
        });
    });

    // Users table constraints

    it('should reject duplicate user emails', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            insertUser(database);

            expect(() => {
                insertUser(database);
            }).toThrow(/UNIQUE constraint failed/i);
        });
    });

    it('should enforce email uniqueness regardless of case', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            insertUser(database);

            expect(() => {
                insertUser(database, 'USER@example.com');
            }).toThrow(/UNIQUE constraint failed/i);
        });
    });

    it('should reject invalid user roles', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(() => {
                insertUser(
                    database,
                    'user@example.com',
                    'invalid-role'
                );
            }).toThrow(/CHECK constraint failed/i);
        });
    });

    it('should reject users without a password hash', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(() => {
                database.prepare(`
          INSERT INTO users (
            name,
            email,
            role,
            created_at
          )
          VALUES (?, ?, ?, ?)
        `).run(
                    'Test User',
                    'user@example.com',
                    'customer',
                    createdAt
                );
            }).toThrow(/NOT NULL constraint failed/i);
        });
    });

    // Events table tests

    it('should create the events table', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(getTable(database, 'events')).toEqual({
                name: 'events',
            });
        });
    });

    it('should insert a valid event', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const eventId = insertEvent(database);

            const event = database.prepare(`
        SELECT
          event_code,
          ticket_price_paise,
          seats_available,
          deleted_at
        FROM events
        WHERE id = ?
      `).get(eventId);

            expect(event).toEqual({
                event_code: 'EVT001',
                ticket_price_paise: 10000,
                seats_available: 20,
                deleted_at: null,
            });
        });
    });

    it('should reject duplicate event codes', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            insertEvent(database);

            expect(() => {
                insertEvent(database);
            }).toThrow(/UNIQUE constraint failed/i);
        });
    });

    it('should reject duplicate event codes during updates', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            insertEvent(database, 'EVT001');

            const secondId = insertEvent(database, 'EVT002');

            expect(() => {
                database.prepare(`
          UPDATE events
          SET event_code = ?
          WHERE id = ?
        `).run('EVT001', secondId);
            }).toThrow(/UNIQUE constraint failed/i);
        });
    });

    it.each([
        {
            label: 'negative ticket prices',
            price: -100,
            seats: 20,
            error: /CHECK constraint failed/i,
        },
        {
            label: 'negative seat counts',
            price: 10000,
            seats: -1,
            error: /CHECK constraint failed/i,
        },
        {
            label: 'fractional ticket prices in paise',
            price: 100.5,
            seats: 20,
            error: /cannot store REAL value in INTEGER column/i,
        },
        {
            label: 'fractional seat counts',
            price: 10000,
            seats: 2.5,
            error: /cannot store REAL value in INTEGER column/i,
        },
    ])('should reject $label', ({ price, seats, error }) => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(() => {
                insertEvent(database, 'EVT001', price, seats);
            }).toThrow(error);
        });
    });

    it('should allow free events with zero available seats', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const eventId = insertEvent(database, 'EVT001', 0, 0);

            const event = database.prepare(`
        SELECT ticket_price_paise, seats_available
        FROM events
        WHERE id = ?
      `).get(eventId);

            expect(event).toEqual({
                ticket_price_paise: 0,
                seats_available: 0,
            });
        });
    });

    // Bookings table tests

    it('should create the bookings table', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            expect(getTable(database, 'bookings')).toEqual({
                name: 'bookings',
            });
        });
    });

    it('should store a valid booking record', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            const bookingId = insertBooking(
                database,
                userId,
                eventId
            );

            const booking = database.prepare(`
        SELECT
          user_id,
          event_id,
          tickets,
          total_price_paise,
          booked_at,
          status
        FROM bookings
        WHERE id = ?
      `).get(bookingId);

            expect(booking).toEqual({
                user_id: userId,
                event_id: eventId,
                tickets: 2,
                total_price_paise: 20000,
                booked_at: createdAt,
                status: 'confirmed',
            });
        });
    });

    it.each([
        { label: 'zero', tickets: 0, error: /CHECK constraint failed/i },
        { label: 'negative', tickets: -1, error: /CHECK constraint failed/i },
        {
            label: 'fractional',
            tickets: 1.5,
            error: /cannot store REAL value in INTEGER column/i,
        },
    ])('should reject $label ticket quantities', ({ tickets, error }) => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            expect(() => {
                insertBooking(database, userId, eventId, tickets);
            }).toThrow(error);
        });
    });

    it('should reject negative booking total prices', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            expect(() => {
                insertBooking(database, userId, eventId, 2, -100);
            }).toThrow(/CHECK constraint failed/i);
        });
    });

    it('should reject fractional booking total prices', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            expect(() => {
                insertBooking(database, userId, eventId, 2, 100.5);
            }).toThrow(/cannot store REAL value in INTEGER column/i);
        });
    });

    it('should reject invalid booking statuses', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            expect(() => {
                insertBooking(
                    database,
                    userId,
                    eventId,
                    2,
                    20000,
                    'invalid-status'
                );
            }).toThrow(/CHECK constraint failed/i);
        });
    });

    it('should reject bookings for nonexistent users', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const eventId = insertEvent(database);

            expect(() => {
                insertBooking(database, 999, eventId);
            }).toThrow(/FOREIGN KEY constraint failed/i);
        });
    });

    it('should reject bookings for nonexistent events', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const userId = insertUser(database);

            expect(() => {
                insertBooking(database, userId, 999);
            }).toThrow(/FOREIGN KEY constraint failed/i);
        });
    });

    it('should support cancelled booking records', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            const bookingId = insertBooking(
                database,
                userId,
                eventId
            );

            database.prepare(`
        UPDATE bookings
        SET status = ?
        WHERE id = ?
      `).run('cancelled', bookingId);

            const booking = database.prepare(`
        SELECT status
        FROM bookings
        WHERE id = ?
      `).get(bookingId);

            expect(booking).toEqual({
                status: 'cancelled',
            });
        });
    });

    // Historical booking integrity

    it('should preserve booking prices when event prices change', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            const bookingId = insertBooking(
                database,
                userId,
                eventId
            );

            database.prepare(`
        UPDATE events
        SET ticket_price_paise = ?
        WHERE id = ?
      `).run(15000, eventId);

            const booking = database.prepare(`
        SELECT total_price_paise
        FROM bookings
        WHERE id = ?
      `).get(bookingId);

            expect(booking).toEqual({
                total_price_paise: 20000,
            });
        });
    });

    it('should prevent physical deletion of events with bookings', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            insertBooking(database, userId, eventId);

            expect(() => {
                database.prepare(`
          DELETE FROM events WHERE id = ?
        `).run(eventId);
            }).toThrow(/FOREIGN KEY constraint failed/i);
        });
    });

    it('should prevent deletion of users with bookings', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            insertBooking(database, userId, eventId);

            expect(() => {
                database.prepare(`
          DELETE FROM users WHERE id = ?
        `).run(userId);
            }).toThrow(/FOREIGN KEY constraint failed/i);
        });
    });

    it('should preserve bookings when an event is soft deleted', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            const { userId, eventId } =
                seedBookingReferences(database);

            const bookingId = insertBooking(
                database,
                userId,
                eventId
            );

            database.prepare(`
        UPDATE events
        SET deleted_at = ?
        WHERE id = ?
      `).run(createdAt, eventId);

            const booking = database.prepare(`
        SELECT event_id, status
        FROM bookings
        WHERE id = ?
      `).get(bookingId);

            expect(booking).toEqual({
                event_id: eventId,
                status: 'confirmed',
            });
        });
    });

    // Migration upgrade and rollback tests

    it('should upgrade version 1 without losing existing users', () => {
        withDatabase((database) => {
            createVersionOneDatabase(database);

            insertUser(database);
        });

        withDatabase((database) => {
            initializeDatabase(database);

            expect(getVersion(database)).toBe(3);

            expect(getTable(database, 'events')).toBeDefined();
            expect(getTable(database, 'bookings')).toBeDefined();

            const users = database.prepare(`
        SELECT email FROM users
      `).all();

            expect(users).toEqual([
                { email: 'user@example.com' },
            ]);
        });
    });

    it('should upgrade version 2 without losing existing events', () => {
        withDatabase((database) => {
            initializeDatabase(database);

            database.exec('DROP TABLE bookings');
            database.exec('PRAGMA user_version = 2');

            insertEvent(database);
        });

        withDatabase((database) => {
            initializeDatabase(database);

            expect(getVersion(database)).toBe(3);
            expect(getTable(database, 'bookings')).toBeDefined();

            const events = database.prepare(`
        SELECT event_code FROM events
      `).all();

            expect(events).toEqual([
                { event_code: 'EVT001' },
            ]);
        });
    });

    it('should roll back pending migrations when a migration fails', () => {
        withDatabase((database) => {
            createVersionOneDatabase(database);

            insertUser(database);

            // Deliberately create a conflicting table.
            database.exec(`
        CREATE TABLE bookings (
          id INTEGER PRIMARY KEY
        )
      `);

            expect(() => {
                initializeDatabase(database);
            }).toThrow(/already exists/i);

            expect(getVersion(database)).toBe(1);

            expect(getTable(database, 'events')).toBeUndefined();

            const users = database.prepare(`
        SELECT email FROM users
      `).all();

            expect(users).toEqual([
                { email: 'user@example.com' },
            ]);
        });
    });

    it('should reject unsupported future schema versions', () => {
        withDatabase((database) => {
            database.exec('PRAGMA user_version = 99');

            expect(() => {
                initializeDatabase(database);
            }).toThrow(/schema version/i);

            expect(getVersion(database)).toBe(99);
        });
    });
});
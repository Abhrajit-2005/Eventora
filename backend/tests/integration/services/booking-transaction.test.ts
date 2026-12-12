import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { DatabaseSync } from 'node:sqlite';

import {
    openDatabase,
} from '../../../src/database/connection.js';

import {
    initializeDatabase,
} from '../../../src/database/initialize.js';

import {
    SqliteEventRepository,
} from '../../../src/repositories/sqlite-event.repository.js';

import {
    SqliteBookingRepository,
} from '../../../src/repositories/sqlite-booking.repository.js';

import {
    SqliteTransactionManager,
} from '../../../src/database/sqlite-transaction-manager.js';

import {
    BookingService,
} from '../../../src/services/booking.service.js';

import {
    createTestDatabase,
} from '../../helpers/testDatabase.js';

describe('Booking transaction rollback integration', () => {
    let database: DatabaseSync;

    let testDatabase:
        ReturnType<typeof createTestDatabase>;

    let eventRepository: SqliteEventRepository;

    let bookingRepository: SqliteBookingRepository;

    let transactionManager: SqliteTransactionManager;

    let service: BookingService;

    const userId = 1;
    const eventId = 1;

    const now = '2030-01-01T10:00:00.000Z';

    function getAvailableSeats(): number {
        const row = database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(eventId);

        return Number(row?.seats_available);
    }

    function getBookingCount(): number {
        const row = database.prepare(`
            SELECT COUNT(*) AS count
            FROM bookings
        `).get();

        return Number(row?.count);
    }

    function getStoredBooking(id: number) {
        return database.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id);
    }

    function createBookingFailureTrigger(): void {
        database.exec(`
            CREATE TRIGGER fail_booking_insert
            BEFORE INSERT ON bookings
            BEGIN
                SELECT RAISE(
                    ABORT,
                    'Simulated booking insertion failure'
                );
            END;
        `);
    }

    function createRestorationFailureTrigger(): void {
        database.exec(`
            CREATE TRIGGER fail_seat_restoration
            BEFORE UPDATE OF seats_available ON events
            WHEN NEW.seats_available > OLD.seats_available
            BEGIN
                SELECT RAISE(
                    ABORT,
                    'Simulated seat restoration failure'
                );
            END;
        `);
    }

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(
            testDatabase.databasePath
        );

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
            userId,
            'Alice',
            'alice@example.com',
            'test-password-hash',
            'customer',
            now,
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
                created_at,
                deleted_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            eventId,
            'EVT-001',
            'Music Concert',
            'City Auditorium',
            'concert',
            '2030-06-01T18:00:00.000Z',
            50000,
            10,
            now,
            null,
        );

        eventRepository =
            new SqliteEventRepository(database);

        bookingRepository =
            new SqliteBookingRepository(database);

        transactionManager =
            new SqliteTransactionManager(database);

        service = new BookingService(
            eventRepository,
            bookingRepository,
            transactionManager,
            () => new Date(now),
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();

        try {
            database?.close();
        } finally {
            testDatabase?.cleanup();
        }
    });

    it('should roll back seat deduction when booking insertion fails', () => {
        createBookingFailureTrigger();

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);

        const deduction = vi.spyOn(
            eventRepository,
            'decreaseAvailableSeats',
        );

        expect(
            () => service.book(userId, eventId, 3)
        ).toThrow(
            'Simulated booking insertion failure'
        );

        expect(deduction)
            .toHaveReturnedWith(true);

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);
    });

    it('should roll back both booking insertion and seat deduction after a later failure', () => {
        const originalCreate =
            bookingRepository.create.bind(
                bookingRepository
            );

        vi.spyOn(
            bookingRepository,
            'create',
        ).mockImplementation(input => {
            const booking = originalCreate(input);

            // Confirm both writes actually succeeded
            // before injecting the failure.
            expect(getAvailableSeats()).toBe(7);

            expect(getBookingCount()).toBe(1);

            expect(getStoredBooking(booking.id))
                .toMatchObject({
                    tickets: 3,
                    total_price_paise: 150000,
                    status: 'confirmed',
                });

            throw new Error(
                'Simulated post-insertion failure'
            );
        });

        expect(
            () => service.book(userId, eventId, 3)
        ).toThrow(
            'Simulated post-insertion failure'
        );

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);
    });

    it('should roll back booking cancellation when seat restoration fails', () => {
        const booking = service.book(
            userId,
            eventId,
            3,
        );

        const originalBooking =
            getStoredBooking(booking.id);

        expect(getAvailableSeats()).toBe(7);

        createRestorationFailureTrigger();

        const cancellation = vi.spyOn(
            bookingRepository,
            'cancel',
        );

        expect(
            () => service.cancel(userId, booking.id)
        ).toThrow(
            'Simulated seat restoration failure'
        );

        expect(cancellation)
            .toHaveReturnedWith(true);

        expect(getAvailableSeats()).toBe(7);

        expect(getBookingCount()).toBe(1);

        expect(getStoredBooking(booking.id))
            .toEqual(originalBooking);

        expect(
            bookingRepository.findById(booking.id)?.status
        ).toBe('confirmed');
    });

    it('should roll back cancellation and restored inventory after a later failure', () => {
        const booking = service.book(
            userId,
            eventId,
            3,
        );

        const originalBooking =
            getStoredBooking(booking.id);

        const originalRestore =
            eventRepository
                .restoreSeatsForCancellation
                .bind(eventRepository);

        vi.spyOn(
            eventRepository,
            'restoreSeatsForCancellation',
        ).mockImplementation((id, seats) => {
            const restored =
                originalRestore(id, seats);

            expect(restored).toBe(true);

            // Both cancellation writes have succeeded
            // but the transaction has not committed.
            expect(getAvailableSeats()).toBe(10);

            expect(
                bookingRepository.findById(booking.id)?.status
            ).toBe('cancelled');

            throw new Error(
                'Simulated post-restoration failure'
            );
        });

        expect(
            () => service.cancel(userId, booking.id)
        ).toThrow(
            'Simulated post-restoration failure'
        );

        expect(getAvailableSeats()).toBe(7);

        expect(getBookingCount()).toBe(1);

        expect(getStoredBooking(booking.id))
            .toEqual(originalBooking);
    });

    it('should allow a successful booking after a failed transaction', () => {
        createBookingFailureTrigger();

        expect(
            () => service.book(userId, eventId, 3)
        ).toThrow(
            'Simulated booking insertion failure'
        );

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(0);

        database.exec(`
            DROP TRIGGER fail_booking_insert;
        `);

        const booking = service.book(
            userId,
            eventId,
            3,
        );

        expect(booking).toMatchObject({
            userId,
            eventId,
            tickets: 3,
            totalPricePaise: 150000,
            status: 'confirmed',
        });

        expect(getAvailableSeats()).toBe(7);

        expect(getBookingCount()).toBe(1);
    });

    it('should allow cancellation retry after rollback without restoring seats twice', () => {
        const booking = service.book(
            userId,
            eventId,
            3,
        );

        createRestorationFailureTrigger();

        expect(
            () => service.cancel(userId, booking.id)
        ).toThrow(
            'Simulated seat restoration failure'
        );

        expect(getAvailableSeats()).toBe(7);

        expect(
            bookingRepository.findById(booking.id)?.status
        ).toBe('confirmed');

        database.exec(`
            DROP TRIGGER fail_seat_restoration;
        `);

        const cancelled = service.cancel(
            userId,
            booking.id,
        );

        expect(cancelled).toEqual({
            ...booking,
            status: 'cancelled',
        });

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(1);

        expect(
            () => service.cancel(userId, booking.id)
        ).toThrow(
            'Booking has already been cancelled'
        );

        expect(getAvailableSeats()).toBe(10);

        expect(getBookingCount()).toBe(1);

        expect(
            bookingRepository.findById(booking.id)
        ).toEqual(cancelled);
    });
});

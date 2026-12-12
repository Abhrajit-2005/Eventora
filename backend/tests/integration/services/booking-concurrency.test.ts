import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';

import { Worker } from 'node:worker_threads';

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

import type {
    WorkerOperation,
    WorkerResult,
} from '../../helpers/booking-concurrency.worker.js';

interface RaceOptions {
    busyTimeoutMs?: number;
    beforeStart?: () => void;
}

type WorkerMessage =
    | { kind: 'ready' }
    | {
        kind: 'result';
        result: WorkerResult;
    };

describe('Booking concurrency integration', () => {
    let database: DatabaseSync;

    let testDatabase:
        ReturnType<typeof createTestDatabase>;

    let bookingService: BookingService;

    const eventId = 1;

    const now = '2030-01-01T10:00:00.000Z';

    const testTimeout = 30000;

    function getState() {
        const event = database.prepare(`
            SELECT seats_available
            FROM events
            WHERE id = ?
        `).get(eventId);

        const bookings = database.prepare(`
            SELECT
                COUNT(*) AS booking_count,

                COALESCE(SUM(
                    CASE
                        WHEN status = 'confirmed'
                        THEN tickets
                        ELSE 0
                    END
                ), 0) AS confirmed_tickets,

                COALESCE(SUM(
                    CASE
                        WHEN status = 'cancelled'
                        THEN 1
                        ELSE 0
                    END
                ), 0) AS cancelled_count

            FROM bookings
            WHERE event_id = ?
        `).get(eventId);

        return {
            seatsAvailable:
                Number(event?.seats_available),

            bookingCount:
                Number(bookings?.booking_count),

            confirmedTickets:
                Number(bookings?.confirmed_tickets),

            cancelledCount:
                Number(bookings?.cancelled_count),
        };
    }

    function expectInventoryInvariant(
        totalSeats: number
    ): void {
        const state = getState();

        expect(state.seatsAvailable)
            .toBeGreaterThanOrEqual(0);

        expect(
            state.seatsAvailable +
            state.confirmedTickets
        ).toBe(totalSeats);
    }

    async function runRace(
        operations: WorkerOperation[],
        options: RaceOptions = {},
    ): Promise<WorkerResult[]> {
        const barrier = new SharedArrayBuffer(
            Int32Array.BYTES_PER_ELEMENT
        );

        const gate = new Int32Array(barrier);

        const workers: Worker[] = [];

        let readyCount = 0;

        try {
            for (const operation of operations) {
                const worker = new Worker(
                    new URL(
                        '../../helpers/booking-concurrency.worker.mjs',
                        import.meta.url,
                    ),
                    {
                        execArgv: [],

                        workerData: {
                            databasePath:
                                testDatabase.databasePath,

                            operation,

                            barrier,

                            busyTimeoutMs:
                                options.busyTimeoutMs ?? 5000,
                        },
                    },
                );

                workers.push(worker);
            }

            const promises = workers.map(
                worker => new Promise<WorkerResult>(
                    (resolve, reject) => {
                        let result:
                            WorkerResult | undefined;

                        let ready = false;

                        const timer = setTimeout(() => {
                            reject(new Error(
                                'Concurrency worker timed out'
                            ));
                        }, 20000);

                        worker.on(
                            'message',
                            (message: WorkerMessage) => {
                                if (
                                    message.kind === 'ready' &&
                                    !ready
                                ) {
                                    ready = true;

                                    readyCount++;

                                    if (
                                        readyCount ===
                                        operations.length
                                    ) {
                                        try {
                                            options.beforeStart?.();

                                            Atomics.store(
                                                gate,
                                                0,
                                                1,
                                            );

                                            Atomics.notify(
                                                gate,
                                                0,
                                            );
                                        } catch (error) {
                                            reject(error);
                                        }
                                    }
                                }

                                if (
                                    message.kind === 'result'
                                ) {
                                    result = message.result;
                                }
                            },
                        );

                        worker.once('error', error => {
                            clearTimeout(timer);

                            reject(error);
                        });

                        worker.once('exit', code => {
                            clearTimeout(timer);

                            if (code !== 0) {
                                reject(new Error(
                                    `Worker exited with code ${code}`
                                ));

                                return;
                            }

                            if (!result) {
                                reject(new Error(
                                    'Worker exited without returning a result'
                                ));

                                return;
                            }

                            resolve(result);
                        });
                    },
                ),
            );

            return await Promise.all(promises);
        } finally {
            await Promise.allSettled(
                workers.map(
                    worker => worker.terminate()
                )
            );
        }
    }

    function expectSingleSuccess(
        results: WorkerResult[],
        failureCode: string,
    ): void {
        const successful = results.filter(
            result => result.ok
        );

        const failed = results.filter(
            result => !result.ok
        );

        expect(successful).toHaveLength(1);

        expect(failed).toHaveLength(1);

        expect(failed[0]).toMatchObject({
            ok: false,
            statusCode: 409,
            code: failureCode,
        });
    }

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(
            testDatabase.databasePath
        );

        initializeDatabase(database);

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
            now,
        );

        insertUser.run(
            2,
            'Bob',
            'bob@example.com',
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

        bookingService = new BookingService(
            new SqliteEventRepository(database),

            new SqliteBookingRepository(database),

            new SqliteTransactionManager(database),

            () => new Date(now),
        );
    });

    afterEach(() => {
        try {
            database?.close();
        } finally {
            testDatabase?.cleanup();
        }
    });

    it(
        'should allow only one customer to book the last available seat',
        async () => {
            database.prepare(`
                UPDATE events
                SET seats_available = 1
                WHERE id = ?
            `).run(eventId);

            const results = await runRace([
                {
                    kind: 'book',
                    userId: 1,
                    eventId,
                    tickets: 1,
                },
                {
                    kind: 'book',
                    userId: 2,
                    eventId,
                    tickets: 1,
                },
            ]);

            expectSingleSuccess(
                results,
                'INSUFFICIENT_SEATS',
            );

            expect(getState()).toEqual({
                seatsAvailable: 0,
                bookingCount: 1,
                confirmedTickets: 1,
                cancelledCount: 0,
            });

            expectInventoryInvariant(1);
        },
        testTimeout,
    );

    it(
        'should prevent overbooking when concurrent requests exceed available inventory',
        async () => {
            const results = await runRace([
                {
                    kind: 'book',
                    userId: 1,
                    eventId,
                    tickets: 6,
                },
                {
                    kind: 'book',
                    userId: 2,
                    eventId,
                    tickets: 6,
                },
            ]);

            expectSingleSuccess(
                results,
                'INSUFFICIENT_SEATS',
            );

            expect(getState()).toEqual({
                seatsAvailable: 4,
                bookingCount: 1,
                confirmedTickets: 6,
                cancelledCount: 0,
            });

            expectInventoryInvariant(10);
        },
        testTimeout,
    );

    it(
        'should restore seats exactly once during concurrent cancellation attempts',
        async () => {
            const booking = bookingService.book(
                1,
                eventId,
                3,
            );

            expect(getState().seatsAvailable)
                .toBe(7);

            const results = await runRace([
                {
                    kind: 'cancel',
                    userId: 1,
                    bookingId: booking.id,
                },
                {
                    kind: 'cancel',
                    userId: 1,
                    bookingId: booking.id,
                },
            ]);

            expectSingleSuccess(
                results,
                'BOOKING_ALREADY_CANCELLED',
            );

            expect(getState()).toEqual({
                seatsAvailable: 10,
                bookingCount: 1,
                confirmedTickets: 0,
                cancelledCount: 1,
            });

            const repository =
                new SqliteBookingRepository(database);

            expect(
                repository.findById(booking.id)
            ).toEqual({
                ...booking,
                status: 'cancelled',
            });

            expectInventoryInvariant(10);
        },
        testTimeout,
    );

    it(
        'should preserve both concurrent seat additions without lost updates',
        async () => {
            const results = await runRace([
                {
                    kind: 'addSeats',
                    eventId,
                    seats: 50,
                },
                {
                    kind: 'addSeats',
                    eventId,
                    seats: 30,
                },
            ]);

            expect(
                results.every(result => result.ok)
            ).toBe(true);

            expect(getState()).toEqual({
                seatsAvailable: 90,
                bookingCount: 0,
                confirmedTickets: 0,
                cancelledCount: 0,
            });

            expectInventoryInvariant(90);
        },
        testTimeout,
    );

    it(
        'should preserve inventory during concurrent booking and seat addition',
        async () => {
            const results = await runRace([
                {
                    kind: 'book',
                    userId: 1,
                    eventId,
                    tickets: 4,
                },
                {
                    kind: 'addSeats',
                    eventId,
                    seats: 5,
                },
            ]);

            expect(
                results.every(result => result.ok)
            ).toBe(true);

            expect(getState()).toEqual({
                seatsAvailable: 11,
                bookingCount: 1,
                confirmedTickets: 4,
                cancelledCount: 0,
            });

            expectInventoryInvariant(15);
        },
        testTimeout,
    );

    it(
        'should propagate SQLite write-lock contention without partial writes',
        async () => {
            let lockAcquired = false;

            let results: WorkerResult[];

            try {
                results = await runRace(
                    [
                        {
                            kind: 'book',
                            userId: 1,
                            eventId,
                            tickets: 3,
                        },
                    ],
                    {
                        busyTimeoutMs: 100,

                        beforeStart: () => {
                            database.exec(
                                'BEGIN IMMEDIATE'
                            );

                            lockAcquired = true;
                        },
                    },
                );

                expect(results).toHaveLength(1);

                const result = results[0];

                expect(result?.ok).toBe(false);

                if (!result || result.ok) {
                    throw new Error(
                        'Expected SQLite lock failure'
                    );
                }

                // SQLite's primary result code 5 is SQLITE_BUSY.
                // Mask extended result-code bits if present.
                expect(result.sqliteCode)
                    .toEqual(expect.any(Number));

                expect(
                    (result.sqliteCode ?? 0) & 0xff
                ).toBe(5);

                expect(result.statusCode)
                    .toBeUndefined();

                expect(result.code)
                    .not.toBe('INSUFFICIENT_SEATS');

                expect(getState()).toEqual({
                    seatsAvailable: 10,
                    bookingCount: 0,
                    confirmedTickets: 0,
                    cancelledCount: 0,
                });
            } finally {
                if (lockAcquired) {
                    database.exec('ROLLBACK');
                }
            }

            // Retry through a separate connection once
            // the competing write lock is released.
            const retry = await runRace([
                {
                    kind: 'book',
                    userId: 1,
                    eventId,
                    tickets: 3,
                },
            ]);

            expect(retry[0]?.ok).toBe(true);

            expect(getState()).toEqual({
                seatsAvailable: 7,
                bookingCount: 1,
                confirmedTickets: 3,
                cancelledCount: 0,
            });

            expectInventoryInvariant(10);
        },
        testTimeout,
    );
});

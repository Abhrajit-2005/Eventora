import {
    parentPort,
    workerData,
} from 'node:worker_threads';

import {
    openDatabase,
} from '../../src/database/connection.js';

import {
    SqliteEventRepository,
} from '../../src/repositories/sqlite-event.repository.js';

import {
    SqliteBookingRepository,
} from '../../src/repositories/sqlite-booking.repository.js';

import {
    SqliteTransactionManager,
} from '../../src/database/sqlite-transaction-manager.js';

import {
    BookingService,
} from '../../src/services/booking.service.js';

import {
    EventInventoryService,
} from '../../src/services/event-inventory.service.js';

export type WorkerOperation =
    | {
        kind: 'book';
        userId: number;
        eventId: number;
        tickets: number;
    }
    | {
        kind: 'cancel';
        userId: number;
        bookingId: number;
    }
    | {
        kind: 'addSeats';
        eventId: number;
        seats: number;
    };

export type WorkerResult =
    | {
        ok: true;
        value: unknown;
    }
    | {
        ok: false;
        message: string;
        code?: string;
        statusCode?: number;
        sqliteCode?: number;
    };

interface WorkerInput {
    databasePath: string;
    operation: WorkerOperation;
    barrier: SharedArrayBuffer;
    busyTimeoutMs: number;
}

const port = parentPort;

if (!port) {
    throw new Error(
        'This module must execute inside a worker thread'
    );
}

const input = workerData as WorkerInput;

const database = openDatabase(
    input.databasePath
);

let result: WorkerResult;

try {
    database.exec(
        `PRAGMA busy_timeout = ${input.busyTimeoutMs}`
    );

    const eventRepository =
        new SqliteEventRepository(database);

    const bookingRepository =
        new SqliteBookingRepository(database);

    const transactionManager =
        new SqliteTransactionManager(database);

    const bookingService = new BookingService(
        eventRepository,
        bookingRepository,
        transactionManager,
        () => new Date('2030-01-01T10:00:00.000Z'),
    );

    const inventoryService =
        new EventInventoryService(
            eventRepository,
            transactionManager,
        );

    const gate = new Int32Array(input.barrier);

    // Inform the parent that initialization is complete.
    port.postMessage({
        kind: 'ready',
    });

    // Wait until the parent releases all workers.
    const waitResult = Atomics.wait(
        gate,
        0,
        0,
        15000,
    );

    if (waitResult === 'timed-out') {
        throw new Error(
            'Concurrency start barrier timed out'
        );
    }

    const operation = input.operation;

    let value: unknown;

    switch (operation.kind) {
        case 'book':
            value = bookingService.book(
                operation.userId,
                operation.eventId,
                operation.tickets,
            );
            break;

        case 'cancel':
            value = bookingService.cancel(
                operation.userId,
                operation.bookingId,
            );
            break;

        case 'addSeats':
            value = inventoryService.addSeats(
                operation.eventId,
                operation.seats,
            );
            break;
    }

    result = {
        ok: true,
        value,
    };
} catch (error) {
    const failure = error as {
        message?: string;
        code?: string;
        statusCode?: number;
        errcode?: number;
    };

    result = {
        ok: false,
        message: failure.message ?? String(error),
        code: failure.code,
        statusCode: failure.statusCode,
        sqliteCode: failure.errcode,
    };
} finally {
    database.close();
}

port.postMessage({
    kind: 'result',
    result,
});

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { openDatabase } from '../../../src/database/connection.js';

import {
    SqliteTransactionManager,
} from '../../../src/database/sqlite-transaction-manager.ts';

import type {
    TransactionManager,
} from '../../../src/interfaces/transaction-manager.js';

import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SqliteTransactionManager', () => {
    let database: ReturnType<typeof openDatabase>;
    let manager: TransactionManager;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(
            testDatabase.databasePath
        );

        database.exec(`
            CREATE TABLE manager_test (
                id INTEGER PRIMARY KEY,
                value TEXT NOT NULL
            ) STRICT;
        `);

        manager = new SqliteTransactionManager(database);
    });

    afterEach(() => {
        try {
            database.close();
        } finally {
            testDatabase.cleanup();
        }
    });

    function insert(value: string): void {
        database.prepare(`
            INSERT INTO manager_test (value)
            VALUES (?)
        `).run(value);
    }

    function count(): number {
        const row = database.prepare(`
            SELECT COUNT(*) AS count
            FROM manager_test
        `).get();

        return Number(row?.count);
    }

    it('should execute the supplied operation exactly once', () => {
        const operation = vi.fn(() => {
            return 'success';
        });

        manager.run(operation);

        expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should return the primitive operation result', () => {
        const result = manager.run(() => 42);

        expect(result).toBe(42);
    });

    it('should preserve the returned object identity', () => {
        const expected = {
            id: 1,
            status: 'confirmed',
        };

        const result = manager.run(() => expected);

        expect(result).toBe(expected);
    });

    it('should commit successful database writes', () => {
        manager.run(() => {
            insert('first');
            insert('second');
        });

        expect(count()).toBe(2);
    });

    it('should roll back database writes when the operation fails', () => {
        expect(() => {
            manager.run(() => {
                insert('first');
                insert('second');

                throw new Error('Operation failed');
            });
        }).toThrow('Operation failed');

        expect(count()).toBe(0);
    });

    it('should preserve the original operation error', () => {
        const originalError = new Error(
            'Original failure'
        );

        let caughtError: unknown;

        try {
            manager.run(() => {
                insert('first');

                throw originalError;
            });
        } catch (error) {
            caughtError = error;
        }

        expect(caughtError).toBe(originalError);
        expect(count()).toBe(0);
    });

    it('should reject Promise-returning operations', () => {
        expect(() => {
            manager.run(() => {
                insert('first');

                return Promise.resolve('success');
            });
        }).toThrow(
            'Transaction operations must be synchronous'
        );

        expect(count()).toBe(0);
    });

    it('should support consecutive transactions after a rollback', () => {
        manager.run(() => {
            insert('first transaction');
        });

        expect(() => {
            manager.run(() => {
                insert('failed transaction');

                throw new Error('Transaction failed');
            });
        }).toThrow('Transaction failed');

        manager.run(() => {
            insert('third transaction');
        });

        expect(count()).toBe(2);

        const rows = database.prepare(`
            SELECT value
            FROM manager_test
            ORDER BY id ASC
        `).all();

        expect(rows).toEqual([
            { value: 'first transaction' },
            { value: 'third transaction' },
        ]);
    });
});

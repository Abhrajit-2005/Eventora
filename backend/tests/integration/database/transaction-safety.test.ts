import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { DatabaseSync } from 'node:sqlite';

import { openDatabase } from '../../../src/database/connection.js';

import { withTransaction } from '../../../src/database/transaction.js';

import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SQLite transaction safety', () => {
    let database: ReturnType<typeof openDatabase>;
    let testDatabase: ReturnType<typeof createTestDatabase>;

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(testDatabase.databasePath);

        database.exec(`
            CREATE TABLE transaction_test (
                id INTEGER PRIMARY KEY,
                value TEXT NOT NULL
            ) STRICT;
        `);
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
            INSERT INTO transaction_test (value)
            VALUES (?)
        `).run(value);
    }

    function count(
        connection: DatabaseSync = database
    ): number {
        const row = connection.prepare(`
            SELECT COUNT(*) AS count
            FROM transaction_test
        `).get();

        return Number(row?.count);
    }

    it('should commit multiple writes atomically', () => {
        withTransaction(database, () => {
            insert('first');
            insert('second');
        });

        expect(count()).toBe(2);
    });

    it('should return the transaction operation result', () => {
        const result = withTransaction(database, () => {
            insert('first');

            return {
                success: true,
                records: 1,
            };
        });

        expect(result).toEqual({
            success: true,
            records: 1,
        });

        expect(count()).toBe(1);
    });

    it('should roll back all writes when an operation fails', () => {
        expect(() => {
            withTransaction(database, () => {
                insert('first');
                insert('second');

                throw new Error('Operation failed');
            });
        }).toThrow('Operation failed');

        expect(count()).toBe(0);
    });

    it('should preserve the original operation error', () => {
        const originalError = new Error(
            'Original operation failure'
        );

        let caughtError: unknown;

        try {
            withTransaction(database, () => {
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
            withTransaction(database, () => {
                insert('first');

                return Promise.resolve('result');
            });
        }).toThrow(
            'Transaction operations must be synchronous'
        );

        expect(count()).toBe(0);
    });

    it('should hide uncommitted writes from another connection', () => {
        const secondDatabase = openDatabase(
            testDatabase.databasePath
        );

        try {
            withTransaction(database, () => {
                insert('uncommitted');

                expect(count(database)).toBe(1);
                expect(count(secondDatabase)).toBe(0);
            });

            expect(count(secondDatabase)).toBe(1);
        } finally {
            secondDatabase.close();
        }
    });

    it('should reject a competing writer without executing its operation', () => {
        const secondDatabase = openDatabase(
            testDatabase.databasePath
        );

        try {
            secondDatabase.exec('PRAGMA busy_timeout = 0');

            const competingOperation = vi.fn(() => {
                secondDatabase.prepare(`
                    INSERT INTO transaction_test (value)
                    VALUES (?)
                `).run('competing write');
            });

            withTransaction(database, () => {
                insert('first writer');

                expect(() => {
                    withTransaction(
                        secondDatabase,
                        competingOperation
                    );
                }).toThrow(/locked|busy/i);

                expect(
                    competingOperation
                ).not.toHaveBeenCalled();

                insert('first writer continued');
            });

            expect(count()).toBe(2);

            withTransaction(
                secondDatabase,
                competingOperation
            );

            expect(
                competingOperation
            ).toHaveBeenCalledTimes(1);

            expect(count()).toBe(3);
        } finally {
            secondDatabase.close();
        }
    });

    it('should preserve the original error even when rollback fails', () => {
        const originalError = new Error(
            'Original operation failure'
        );

        const rollbackError = new Error(
            'Rollback failed'
        );

        const originalExec = database.exec.bind(database);

        const execSpy = vi.spyOn(
            database,
            'exec'
        ).mockImplementation((sql: string) => {
            if (sql === 'ROLLBACK') {
                throw rollbackError;
            }

            originalExec(sql);
        });

        let caughtError: unknown;

        try {
            withTransaction(database, () => {
                insert('first');

                throw originalError;
            });
        } catch (error) {
            caughtError = error;
        } finally {
            execSpy.mockRestore();

            // Clean up the simulated rollback failure.
            originalExec('ROLLBACK');
        }

        expect(caughtError).toBe(originalError);
        expect(count()).toBe(0);
    });
});

import type { DatabaseSync } from 'node:sqlite';

/**
 * Executes a synchronous operation within an atomic SQLite transaction.
 * Nested transactions and asynchronous operations are not supported.
 */
export function withTransaction<T>(
    database: DatabaseSync,
    operation: () => T
): T {
    database.exec('BEGIN IMMEDIATE');

    try {
        const result = operation();

        if (
            result !== null &&
            (typeof result === 'object' ||
                typeof result === 'function') &&
            'then' in result &&
            typeof result.then === 'function'
        ) {
            throw new Error(
                'Transaction operations must be synchronous'
            );
        }

        database.exec('COMMIT');

        return result;
    } catch (error) {
        try {
            database.exec('ROLLBACK');
        } catch (rollbackError) {
            console.error(
                'SQLite transaction rollback failed:',
                rollbackError
            );
        }

        throw error;
    }
}

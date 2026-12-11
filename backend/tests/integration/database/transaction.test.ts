import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest';

import type { DatabaseSync } from 'node:sqlite';

import { openDatabase } from '../../../src/database/connection.js';
import { withTransaction } from '../../../src/database/transaction.js';
import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SQLite transaction infrastructure', () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;
    let database: DatabaseSync;

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(testDatabase.databasePath);

        database.exec(`
      CREATE TABLE inventory (
        id INTEGER PRIMARY KEY,
        quantity INTEGER NOT NULL CHECK (quantity >= 0)
      ) STRICT;

      INSERT INTO inventory (id, quantity)
      VALUES (1, 10);

      CREATE TABLE transaction_records (
        id INTEGER PRIMARY KEY,
        description TEXT NOT NULL
      ) STRICT;
    `);
    });

    afterEach(() => {
        try {
            database?.close();
        } finally {
            testDatabase?.cleanup();
        }
    });

    function getQuantity(
        connection: DatabaseSync = database
    ) {
        return connection.prepare(`
      SELECT quantity
      FROM inventory
      WHERE id = 1
    `).get()?.quantity;
    }

    function getRecordCount() {
        return database.prepare(`
      SELECT COUNT(*) AS count
      FROM transaction_records
    `).get()?.count;
    }

    function deductQuantity(quantity: number): void {
        database.prepare(`
      UPDATE inventory
      SET quantity = quantity - ?
      WHERE id = 1
    `).run(quantity);
    }

    function insertRecord(description: string): void {
        database.prepare(`
      INSERT INTO transaction_records (description)
      VALUES (?)
    `).run(description);
    }

    it('should commit changes after a successful operation', () => {
        withTransaction(database, () => {
            deductQuantity(3);
        });

        const secondConnection = openDatabase(
            testDatabase.databasePath
        );

        try {
            expect(getQuantity(secondConnection)).toBe(7);
        } finally {
            secondConnection.close();
        }
    });

    it('should return the result of the operation', () => {
        const result = withTransaction(database, () => {
            return {
                success: true,
                quantity: 3,
            };
        });

        expect(result).toEqual({
            success: true,
            quantity: 3,
        });
    });

    it('should commit multiple database operations together', () => {
        withTransaction(database, () => {
            deductQuantity(3);

            insertRecord('Reserved 3 items');
        });

        expect(getQuantity()).toBe(7);

        expect(getRecordCount()).toBe(1);
    });

    it('should roll back changes when the operation throws', () => {
        expect(() => {
            withTransaction(database, () => {
                deductQuantity(3);

                insertRecord('Reserved 3 items');

                throw new Error('Operation failed');
            });
        }).toThrow('Operation failed');

        expect(getQuantity()).toBe(10);

        expect(getRecordCount()).toBe(0);
    });

    it('should roll back preceding writes when a constraint fails', () => {
        expect(() => {
            withTransaction(database, () => {
                insertRecord('Attempted reservation');

                deductQuantity(11);
            });
        }).toThrow(/CHECK constraint failed/i);

        expect(getQuantity()).toBe(10);

        expect(getRecordCount()).toBe(0);
    });

    it('should propagate the original error', () => {
        const originalError = new Error('Unexpected failure');

        expect(() => {
            withTransaction(database, () => {
                throw originalError;
            });
        }).toThrow(originalError);

        try {
            withTransaction(database, () => {
                throw originalError;
            });
        } catch (error) {
            expect(error).toBe(originalError);
        }
    });

    it('should allow another transaction after a rollback', () => {
        expect(() => {
            withTransaction(database, () => {
                deductQuantity(3);

                throw new Error('Failed operation');
            });
        }).toThrow('Failed operation');

        withTransaction(database, () => {
            deductQuantity(2);

            insertRecord('Successful operation');
        });

        expect(getQuantity()).toBe(8);

        expect(getRecordCount()).toBe(1);
    });

    it('should reject nested transactions without corrupting the outer transaction', () => {
        withTransaction(database, () => {
            deductQuantity(2);

            expect(() => {
                withTransaction(database, () => {
                    deductQuantity(5);
                });
            }).toThrow();

            insertRecord('Outer transaction');
        });

        expect(getQuantity()).toBe(8);

        expect(getRecordCount()).toBe(1);
    });

    it('should reject asynchronous operations without committing changes', () => {
        expect(() => {
            withTransaction(database, () => {
                deductQuantity(3);

                return Promise.resolve('result');
            });
        }).toThrow(/synchronous/i);

        expect(getQuantity()).toBe(10);
    });

    it('should reject a conflicting write transaction without modifying existing data', () => {
        const secondConnection = openDatabase(
            testDatabase.databasePath
        );

        try {
            // Keep the lock contention test fast.
            secondConnection.exec('PRAGMA busy_timeout = 0');

            withTransaction(database, () => {
                deductQuantity(3);

                expect(() => {
                    withTransaction(secondConnection, () => {
                        secondConnection.exec(`
              UPDATE inventory
              SET quantity = quantity - 5
              WHERE id = 1
            `);
                    });
                }).toThrow(/locked|busy/i);
            });

            expect(getQuantity(secondConnection)).toBe(7);

            // The second connection must remain usable.
            withTransaction(secondConnection, () => {
                secondConnection.exec(`
          UPDATE inventory
          SET quantity = quantity - 2
          WHERE id = 1
        `);
            });

            expect(getQuantity()).toBe(5);
        } finally {
            secondConnection.close();
        }
    });
});
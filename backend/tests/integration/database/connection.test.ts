import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest';

import { openDatabase } from '../../../src/database/connection.js';
import { createTestDatabase } from '../../helpers/testDatabase.js';

describe('SQLite database connection', () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;

    beforeEach(() => {
        testDatabase = createTestDatabase();
    });

    afterEach(() => {
        testDatabase?.cleanup();
    });

    it('should persist data after closing and reopening the database', () => {
        const database = openDatabase(
            testDatabase.databasePath
        );

        try {
            database.exec(`
        CREATE TABLE persistence_test (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL
        )
      `);

            database
                .prepare(
                    'INSERT INTO persistence_test (name) VALUES (?)'
                )
                .run('Test Event');
        } finally {
            database.close();
        }

        const reopenedDatabase = openDatabase(
            testDatabase.databasePath
        );

        try {
            const result = reopenedDatabase
                .prepare(
                    'SELECT name FROM persistence_test WHERE id = ?'
                )
                .get(1);

            expect(result).toEqual({
                name: 'Test Event',
            });
        } finally {
            reopenedDatabase.close();
        }
    });

    it('should enable foreign key enforcement', () => {
        const database = openDatabase(
            testDatabase.databasePath
        );

        try {
            const result = database
                .prepare('PRAGMA foreign_keys')
                .get();

            expect(result).toEqual({
                foreign_keys: 1,
            });
        } finally {
            database.close();
        }
    });

    it('should configure a busy timeout of 1000 milliseconds', () => {
        const database = openDatabase(
            testDatabase.databasePath
        );

        try {
            const result = database
                .prepare('PRAGMA busy_timeout')
                .get();

            expect(result).toEqual({
                timeout: 1000,
            });
        } finally {
            database.close();
        }
    });
});
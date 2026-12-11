import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../../../src/database/connection.js';

describe('SQLite database connection', () => {
    it('should persist data after closing and reopening the database', () => {
        const tempDirectory = mkdtempSync(
            join(tmpdir(), 'event-ticket-db-')
        );

        const databasePath = join(tempDirectory, 'test.sqlite');

        try {
            const database = openDatabase(databasePath);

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

            const reopenedDatabase = openDatabase(databasePath);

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
        } finally {
            rmSync(tempDirectory, {
                recursive: true,
                force: true,
            });
        }
    });

    it('should enable foreign key enforcement', () => {
        const tempDirectory = mkdtempSync(
            join(tmpdir(), 'event-ticket-db-')
        );

        const databasePath = join(tempDirectory, 'test.sqlite');

        try {
            const database = openDatabase(databasePath);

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
        } finally {
            rmSync(tempDirectory, {
                recursive: true,
                force: true,
            });
        }
    });

    it('should configure a busy timeout of 1000 milliseconds', () => {
        const tempDirectory = mkdtempSync(
            join(tmpdir(), 'event-ticket-db-')
        );

        const databasePath = join(tempDirectory, 'test.sqlite');

        try {
            const database = openDatabase(databasePath);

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
        } finally {
            rmSync(tempDirectory, {
                recursive: true,
                force: true,
            });
        }
    });
});
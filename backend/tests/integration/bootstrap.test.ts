import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest';

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

import request from 'supertest';

import { createApplication } from '../../src/bootstrap.js';
import { openDatabase } from '../../src/database/connection.js';
import { createTestDatabase } from '../helpers/testDatabase.js';

describe('Application bootstrap', () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;

    beforeEach(() => {
        testDatabase = createTestDatabase();
    });

    afterEach(() => {
        testDatabase?.cleanup();
    });

    it('should create an Express application with an initialized persistent database', async () => {
        const databasePath = join(
            dirname(testDatabase.databasePath),
            'nested',
            'application.sqlite'
        );

        expect(existsSync(databasePath)).toBe(false);

        const { app, database } =
            createApplication(databasePath);

        try {
            expect(existsSync(databasePath)).toBe(true);

            const version = database
                .prepare('PRAGMA user_version')
                .get();

            expect(version).toEqual({
                user_version: 3,
            });

            const tables = database.prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
          AND name IN ('users', 'events', 'bookings')
        ORDER BY name
      `).all();

            expect(tables).toEqual([
                { name: 'bookings' },
                { name: 'events' },
                { name: 'users' },
            ]);

            await request(app)
                .get('/nonexistent-route')
                .expect(404)
                .expect('X-Content-Type-Options', 'nosniff');
        } finally {
            database.close();
        }
    });

    it('should preserve existing data when the application restarts', () => {
        const firstApplication = createApplication(
            testDatabase.databasePath
        );

        try {
            firstApplication.database.prepare(`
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
                'user@example.com',
                'test-password-hash',
                'customer',
                '2026-12-11T10:00:00.000Z'
            );
        } finally {
            firstApplication.database.close();
        }

        const secondApplication = createApplication(
            testDatabase.databasePath
        );

        try {
            const user = secondApplication.database.prepare(`
        SELECT name, email, role
        FROM users
        WHERE email = ?
      `).get('user@example.com');

            expect(user).toEqual({
                name: 'Test User',
                email: 'user@example.com',
                role: 'customer',
            });
        } finally {
            secondApplication.database.close();
        }
    });

    it('should reject application initialization for an unsupported database version', () => {
        const database = openDatabase(
            testDatabase.databasePath
        );

        try {
            database.exec('PRAGMA user_version = 99');
        } finally {
            database.close();
        }

        expect(() => {
            createApplication(testDatabase.databasePath);
        }).toThrow(/schema version/i);

        const reopenedDatabase = openDatabase(
            testDatabase.databasePath
        );

        try {
            const version = reopenedDatabase
                .prepare('PRAGMA user_version')
                .get();

            expect(version).toEqual({
                user_version: 99,
            });
        } finally {
            reopenedDatabase.close();
        }
    });
});
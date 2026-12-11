import {
    describe,
    it,
    expect,
    beforeEach,
    afterEach,
} from 'vitest';

import { dirname, join } from 'node:path';
import request from 'supertest';

import { startServer } from '../../src/http-server.js';
import { createTestDatabase } from '../helpers/testDatabase.js';

describe('HTTP server lifecycle', () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;

    beforeEach(() => {
        testDatabase = createTestDatabase();
    });

    afterEach(() => {
        testDatabase?.cleanup();
    });

    it('should start an HTTP server with an initialized database', async () => {
        const running = await startServer(
            testDatabase.databasePath,
            0
        );

        try {
            expect(running.server.listening).toBe(true);

            const version = running.database
                .prepare('PRAGMA user_version')
                .get();

            expect(version).toEqual({
                user_version: 3,
            });

            await request(running.server)
                .get('/nonexistent-route')
                .expect(404)
                .expect('X-Content-Type-Options', 'nosniff');
        } finally {
            await running.close();
        }
    });

    it('should close the HTTP server and database during shutdown', async () => {
        const running = await startServer(
            testDatabase.databasePath,
            0
        );

        try {
            expect(running.server.listening).toBe(true);

            await running.close();

            expect(running.server.listening).toBe(false);

            expect(() => {
                running.database.prepare('SELECT 1').get();
            }).toThrow();
        } finally {
            await running.close();
        }
    });

    it('should safely handle repeated shutdown requests', async () => {
        const running = await startServer(
            testDatabase.databasePath,
            0
        );

        try {
            await Promise.all([
                running.close(),
                running.close(),
            ]);

            await expect(
                running.close()
            ).resolves.toBeUndefined();

            expect(running.server.listening).toBe(false);
        } finally {
            await running.close();
        }
    });

    it('should reject startup when the requested port is already occupied', async () => {
        const running = await startServer(
            testDatabase.databasePath,
            0
        );

        try {
            const address = running.server.address();

            if (!address || typeof address === 'string') {
                throw new Error('Expected a TCP server address');
            }

            const secondDatabasePath = join(
                dirname(testDatabase.databasePath),
                'second.sqlite'
            );

            await expect(
                startServer(
                    secondDatabasePath,
                    address.port
                )
            ).rejects.toMatchObject({
                code: 'EADDRINUSE',
            });

            expect(running.server.listening).toBe(true);
        } finally {
            await running.close();
        }
    });
});
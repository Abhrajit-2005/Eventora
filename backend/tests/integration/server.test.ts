import { describe, it, expect, vi } from 'vitest';

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

import { openDatabase } from '../../src/database/connection.js';
import { createTestDatabase } from '../helpers/testDatabase.js';

describe('Production server entry point', () => {
    it('should initialize the configured persistent database before starting the server', async () => {
        const testDatabase = createTestDatabase();

        const child = spawn(
            process.execPath,
            ['--import', 'tsx', 'src/server.ts'],
            {
                cwd: process.cwd(),
                env: {
                    ...process.env,
                    PORT: '0',
                    DATABASE_PATH: testDatabase.databasePath,
                },
                stdio: ['ignore', 'pipe', 'pipe'],
            }
        );

        let output = '';
        let startupError: Error | undefined;

        const closed = new Promise<void>((resolve) => {
            child.once('close', () => resolve());
        });

        child.on('error', (error) => {
            startupError = error;
        });

        child.stdout.on('data', (data) => {
            output += data.toString();
        });

        child.stderr.on('data', (data) => {
            output += data.toString();
        });

        try {
            await vi.waitFor(
                () => {
                    if (startupError) {
                        throw startupError;
                    }

                    expect(output).toContain(
                        'Server running on port'
                    );
                },
                {
                    timeout: 5000,
                    interval: 50,
                }
            );

            expect(
                existsSync(testDatabase.databasePath)
            ).toBe(true);

            const database = openDatabase(
                testDatabase.databasePath
            );

            try {
                const version = database
                    .prepare('PRAGMA user_version')
                    .get();

                expect(version).toEqual({
                    user_version: 3,
                });
            } finally {
                database.close();
            }
        } finally {
            try {
                if (
                    child.exitCode === null &&
                    child.signalCode === null
                ) {
                    child.kill();
                }

                await closed;
            } finally {
                testDatabase.cleanup();
            }
        }
    }, 15000);
});
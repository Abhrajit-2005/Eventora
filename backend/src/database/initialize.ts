import type { DatabaseSync } from 'node:sqlite';

import { createUsersTableSql } from './migrations/001-create-users.js';
import { createEventsTableSql } from './migrations/002-create-events.js';
import { createBookingsTableSql } from './migrations/003-create-bookings.js';

const migrations = [
    {
        version: 1,
        sql: createUsersTableSql,
    },
    {
        version: 2,
        sql: createEventsTableSql,
    },
    {
        version: 3,
        sql: createBookingsTableSql,
    },
];

const latestSchemaVersion = migrations.length;

export function initializeDatabase(
    database: DatabaseSync
): void {
    database.exec('BEGIN IMMEDIATE');

    try {
        const result = database
            .prepare('PRAGMA user_version')
            .get();

        const currentVersion = result?.user_version;

        if (
            typeof currentVersion !== 'number' ||
            !Number.isInteger(currentVersion) ||
            currentVersion < 0 ||
            currentVersion > latestSchemaVersion
        ) {
            throw new Error(
                `Unsupported database schema version: ${currentVersion}`
            );
        }

        for (const migration of migrations) {
            if (migration.version > currentVersion) {
                database.exec(migration.sql);

                database.exec(
                    `PRAGMA user_version = ${migration.version}`
                );
            }
        }

        database.exec('COMMIT');
    } catch (error) {
        database.exec('ROLLBACK');

        throw error;
    }
}
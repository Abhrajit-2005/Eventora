import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';

import { createApp } from './app.js';
import { openDatabase } from './database/connection.js';
import { initializeDatabase } from './database/initialize.js';

export interface ApplicationContext {
    app: Express;
    database: DatabaseSync;
}

export function createApplication(
    databasePath: string
): ApplicationContext {
    mkdirSync(dirname(databasePath), {
        recursive: true,
    });

    const database = openDatabase(databasePath);

    try {
        initializeDatabase(database);

        const app = createApp();

        return {
            app,
            database,
        };
    } catch (error) {
        database.close();

        throw error;
    }
}
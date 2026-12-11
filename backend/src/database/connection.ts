import { DatabaseSync } from 'node:sqlite';

export function openDatabase(filePath: string): DatabaseSync {
    const database = new DatabaseSync(filePath);

    database.exec('PRAGMA foreign_keys = ON');
    database.exec('PRAGMA busy_timeout = 1000');

    return database;
}
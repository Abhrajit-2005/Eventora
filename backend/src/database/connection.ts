import { DatabaseSync } from 'node:sqlite';

export function openDatabase(filePath: string): DatabaseSync {
    return new DatabaseSync(filePath);
}
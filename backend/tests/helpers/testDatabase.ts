import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function createTestDatabase() {
    const tempDirectory = mkdtempSync(
        join(tmpdir(), 'event-ticket-db-')
    );

    const databasePath = join(tempDirectory, 'test.sqlite');

    return {
        databasePath,

        cleanup(): void {
            rmSync(tempDirectory, {
                recursive: true,
                force: true,
            });
        },
    };
}
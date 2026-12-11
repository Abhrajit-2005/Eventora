import 'dotenv/config';
import { resolve } from 'node:path';

import { startServer } from './http-server.js';

async function main(): Promise<void> {
    const port = Number(process.env.PORT ?? '4000');

    const databasePath = resolve(
        process.env.DATABASE_PATH ??
        './data/event-ticket-booking.sqlite'
    );

    const running = await startServer(databasePath, port);

    const address = running.server.address();

    const actualPort =
        address && typeof address !== 'string'
            ? address.port
            : port;

    console.log(`Server running on port ${actualPort}`);

    let shuttingDown = false;

    async function shutdown(signal: string): Promise<void> {
        if (shuttingDown) {
            return;
        }

        shuttingDown = true;

        console.log(`Received ${signal}. Shutting down server...`);

        try {
            await running.close();

            console.log('Server and database closed successfully');
        } catch (error) {
            console.error('Shutdown failed:', error);

            process.exitCode = 1;
        }
    }

    process.on('SIGINT', () => {
        void shutdown('SIGINT');
    });

    process.on('SIGTERM', () => {
        void shutdown('SIGTERM');
    });
}

main().catch((error) => {
    console.error('Application startup failed:', error);

    process.exitCode = 1;
});
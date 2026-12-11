import { createServer, type Server } from 'node:http';

import {
    createApplication,
    type ApplicationContext,
} from './bootstrap.js';

export interface RunningApplication extends ApplicationContext {
    server: Server;

    close(): Promise<void>;
}

export async function startServer(
    databasePath: string,
    port: number
): Promise<RunningApplication> {
    const { app, database } = createApplication(databasePath);

    const server = createServer(app);

    try {
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);

            server.listen(port, () => {
                server.removeListener('error', reject);

                resolve();
            });
        });
    } catch (error) {
        database.close();

        throw error;
    }

    let shutdownPromise: Promise<void> | undefined;

    function close(): Promise<void> {
        if (!shutdownPromise) {
            shutdownPromise = new Promise<void>((resolve, reject) => {
                server.close((error) => {
                    if (error) {
                        reject(error);
                        return;
                    }

                    try {
                        database.close();

                        resolve();
                    } catch (databaseError) {
                        reject(databaseError);
                    }
                });
            });
        }

        return shutdownPromise;
    }

    return {
        app,
        database,
        server,
        close,
    };
}
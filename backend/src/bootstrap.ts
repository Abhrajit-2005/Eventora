
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import type { DatabaseSync } from "node:sqlite";
import type { Express } from "express";

import { createApp } from "./app.js";

import { openDatabase } from "./database/connection.js";

import { initializeDatabase } from "./database/initialize.js";

import { loadAuthConfig } from "./config/auth.config.js";

import { SQLiteUserRepository } from "./repositories/sqlite-user.repository.js";

import { BcryptPasswordHasher } from "./utils/bcrypt-password-hasher.js";

import { JwtTokenService } from "./utils/jwt-token-service.js";

import { AuthService } from "./services/auth.service.js";

import { AuthController } from "./controllers/auth.controller.js";

import { createAuthRouter } from "./routes/auth.routes.js";

import { SqliteEventRepository } from
    './repositories/sqlite-event.repository.js';

import { EventService } from
    './services/event.service.js';

import { EventController } from
    './controllers/event.controller.js';

import { createEventRouter } from
    './routes/event.routes.js';

import {
    SqliteBookingRepository,
} from './repositories/sqlite-booking.repository.js';

import {
    SqliteTransactionManager,
} from './database/sqlite-transaction-manager.js';

import {
    BookingService,
} from './services/booking.service.js';

import {
    EventInventoryService,
} from './services/event-inventory.service.js';

import {
    BookingController,
} from './controllers/booking.controller.js';

import {
    EventInventoryController,
} from './controllers/event-inventory.controller.js';

import {
    createBookingRouter,
} from './routes/booking.routes.js';

export interface ApplicationContext {
    app: Express;
    database: DatabaseSync;
}

export function createApplication(
    databasePath: string,
): ApplicationContext {
    const authConfig = loadAuthConfig();

    mkdirSync(dirname(databasePath), {
        recursive: true,
    });

    const database = openDatabase(databasePath);

    try {
        initializeDatabase(database);

        const userRepository =
            new SQLiteUserRepository(database);

        const passwordHasher =
            new BcryptPasswordHasher(
                authConfig.bcryptSaltRounds,
            );

        const tokenService =
            new JwtTokenService(
                authConfig.jwtSecret,
                authConfig.jwtExpirationSeconds,
            );

        const authService = new AuthService(
            userRepository,
            passwordHasher,
            tokenService,
        );

        const authController =
            new AuthController(authService);

        const authRouter =
            createAuthRouter(authController);

        const eventRepository = new SqliteEventRepository(
            database
        );

        const eventService = new EventService(
            eventRepository
        );

        const eventController = new EventController(
            eventService
        );

        const eventRouter = createEventRouter(
            eventController,
            tokenService
        );

        const bookingRepository =
            new SqliteBookingRepository(database);

        const transactionManager =
            new SqliteTransactionManager(database);

        const bookingService = new BookingService(
            eventRepository,
            bookingRepository,
            transactionManager,
        );

        const inventoryService = new EventInventoryService(
            eventRepository,
            transactionManager,
        );

        const bookingController =
            new BookingController(bookingService);

        const inventoryController =
            new EventInventoryController(inventoryService);

        const bookingRouter = createBookingRouter(
            bookingController,
            inventoryController,
            tokenService,
        );

        const app = createApp(authRouter, eventRouter, bookingRouter, process.env.FRONTEND_URL);

        return {
            app,
            database,
        };
    } catch (error) {
        database.close();

        throw error;
    }
}

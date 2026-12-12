import express, { type Router } from "express";
import cors from "cors";
import helmet from "helmet";

import {
    errorHandler,
    notFoundHandler,
} from "./middlewares/error.middleware.js";

export function createApp(
    authRouter?: Router,
    eventRouter?: Router,
    bookingRouter?: Router,
    frontendUrl: string = 'http://localhost:5173',
) {
    const app = express();

    app.use(helmet());

    app.use(cors({
        origin: (origin, callback) => {
            callback(null, origin === frontendUrl);
        },
    }));

    app.use(express.json());

    app.get('/api/health', (_req, res) => {
        res.status(200).json({
            status: 'ok',
        });
    });

    if (authRouter) {
        app.use('/api/auth', authRouter);
    }

    if (eventRouter) {
        app.use('/api/events', eventRouter);
    }

    if (bookingRouter) {
        app.use('/api', bookingRouter);
    }

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
import express, { type Router } from "express";
import cors from "cors";
import helmet from "helmet";

import {
    errorHandler,
    notFoundHandler,
} from "./middlewares/error.middleware.js";

export function createApp(
    authRouter?: Router,
    eventRouter?: Router
) {
    const app = express();

    app.use(helmet());
    app.use(cors());
    app.use(express.json());

    if (authRouter) {
        app.use('/api/auth', authRouter);
    }

    if (eventRouter) {
        app.use('/api/events', eventRouter);
    }

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}
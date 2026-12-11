
import type { RequestHandler } from "express";

import type {
    AuthIdentity,
    TokenService,
} from "../interfaces/token-service.js";

import { AppError } from "../errors/app.error.js";

declare global {
    namespace Express {
        interface Request {
            auth?: AuthIdentity;
        }
    }
}

export function authenticate(
    tokenService: TokenService,
): RequestHandler {
    return (req, _res, next) => {
        const authorization = req.headers.authorization;

        if (!authorization) {
            next(
                new AppError(
                    401,
                    "UNAUTHORIZED",
                    "Authentication required",
                ),
            );

            return;
        }

        const match = /^Bearer +([^\s,]+)$/i.exec(
            authorization,
        );

        const token = match?.[1];

        if (!token) {
            next(
                new AppError(
                    401,
                    "UNAUTHORIZED",
                    "Authentication required",
                ),
            );

            return;
        }

        const identity = tokenService.verify(token);

        if (!identity) {
            next(
                new AppError(
                    401,
                    "UNAUTHORIZED",
                    "Authentication required",
                ),
            );

            return;
        }

        req.auth = identity;

        next();
    };
}

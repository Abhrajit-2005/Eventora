
import type { RequestHandler } from "express";

import type { UserRole } from "../models/user.model.js";

import { AppError } from "../errors/app.error.js";

export function requireRole(
    requiredRole: UserRole,
): RequestHandler {
    return (req, _res, next) => {
        if (!req.auth) {
            next(
                new AppError(
                    401,
                    "UNAUTHORIZED",
                    "Authentication required",
                ),
            );

            return;
        }

        if (req.auth.role !== requiredRole) {
            next(
                new AppError(
                    403,
                    "FORBIDDEN",
                    "Insufficient permissions",
                ),
            );

            return;
        }

        next();
    };
}

import type {
    ErrorRequestHandler,
    RequestHandler,
} from "express";

import { AppError } from "../errors/app.error.js";

import { DuplicateEmailError } from "../errors/duplicate-email.error.js";

function isMalformedJson(error: unknown): boolean {
    return (
        error instanceof SyntaxError &&
        "status" in error &&
        error.status === 400 &&
        "type" in error &&
        error.type === "entity.parse.failed"
    );
}

export const notFoundHandler: RequestHandler = (
    _req,
    _res,
    next,
) => {
    next(
        new AppError(
            404,
            "NOT_FOUND",
            "Route not found",
        ),
    );
};

export const errorHandler: ErrorRequestHandler = (
    error: unknown,
    _req,
    res,
    next,
) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    if (
        error instanceof AppError &&
        error.statusCode !== 500
    ) {
        res.status(error.statusCode).json({
            error: {
                code: error.code,
                message: error.message,
            },
        });

        return;
    }

    if (error instanceof DuplicateEmailError) {
        res.status(409).json({
            error: {
                code: "DUPLICATE_EMAIL",
                message: error.message,
            },
        });

        return;
    }

    if (isMalformedJson(error)) {
        res.status(400).json({
            error: {
                code: "VALIDATION_ERROR",
                message: "Invalid JSON request body",
            },
        });

        return;
    }

    res.status(500).json({
        error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "An unexpected error occurred",
        },
    });
};
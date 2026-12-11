
import type { RequestHandler } from "express";

import type { ZodType } from "zod";

import { AppError } from "../errors/app.error.js";

export function validateBody(
    schema: ZodType,
): RequestHandler {
    return (req, _res, next) => {
        const result = schema.safeParse(req.body);

        if (!result.success) {
            const message = result.error.issues
                .map((issue) => {
                    if (issue.code === "unrecognized_keys") {
                        return "Unexpected request fields";
                    }

                    const field = issue.path
                        .map(String)
                        .join(".");

                    return field
                        ? `${field}: ${issue.message}`
                        : issue.message;
                })
                .join("; ");

            next(
                new AppError(
                    400,
                    "VALIDATION_ERROR",
                    message,
                ),
            );

            return;
        }

        req.body = result.data;

        next();
    };
}

function createValidationError(
    issues: readonly {
        code: string;
        path: readonly PropertyKey[];
        message: string;
    }[]
): AppError {
    const message = issues.map(issue => {
        if (issue.code === 'unrecognized_keys') {
            return 'Unexpected request fields';
        }

        const field = issue.path
            .map(String)
            .join('.');

        return field
            ? `${field}: ${issue.message}`
            : issue.message;
    }).join('; ');

    return new AppError(
        400,
        'VALIDATION_ERROR',
        message
    );
}

export function validateQuery(
    schema: ZodType
): RequestHandler {
    return (req, res, next) => {
        const result = schema.safeParse(req.query);

        if (!result.success) {
            next(
                createValidationError(
                    result.error.issues
                )
            );

            return;
        }

        res.locals.validatedQuery = result.data;

        next();
    };
}

export function validateParams(
    schema: ZodType
): RequestHandler {
    return (req, res, next) => {
        const result = schema.safeParse(req.params);

        if (!result.success) {
            next(
                createValidationError(
                    result.error.issues
                )
            );

            return;
        }

        res.locals.validatedParams = result.data;

        next();
    };
}
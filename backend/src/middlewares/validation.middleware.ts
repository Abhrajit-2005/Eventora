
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

export function validateQuery(
    _schema: ZodType
): RequestHandler {
    return (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };
}

export function validateParams(
    _schema: ZodType
): RequestHandler {
    return (_req, _res, next) => {
        next(new Error('Method not implemented'));
    };
}
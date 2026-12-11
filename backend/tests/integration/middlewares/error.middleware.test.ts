
import {
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import express, { type Express } from "express";
import request from "supertest";

import { AppError } from "../../../src/errors/app.error.ts";

import { DuplicateEmailError } from "../../../src/errors/duplicate-email.error.js";

import {
    errorHandler,
    notFoundHandler,
} from "../../../src/middlewares/error.middleware.ts";

describe("Centralized error handling", () => {
    let app: Express;

    beforeEach(() => {
        app = express();

        app.use(express.json());

        app.get("/validation-error", () => {
            throw new AppError(
                400,
                "VALIDATION_ERROR",
                "Invalid request data",
            );
        });

        app.get("/unauthorized", () => {
            throw new AppError(
                401,
                "UNAUTHORIZED",
                "Authentication required",
            );
        });

        app.get("/forbidden", () => {
            throw new AppError(
                403,
                "FORBIDDEN",
                "Insufficient permissions",
            );
        });

        app.get("/not-found", () => {
            throw new AppError(
                404,
                "NOT_FOUND",
                "Resource not found",
            );
        });

        app.get("/conflict", () => {
            throw new AppError(
                409,
                "CONFLICT",
                "Operation conflicts with existing data",
            );
        });

        app.get("/duplicate-email", () => {
            throw new DuplicateEmailError();
        });

        app.get("/unexpected-error", () => {
            throw new Error("Unexpected database failure");
        });

        app.get("/sensitive-error", () => {
            throw new Error(
                "Database path: /private/database.sqlite; secret=test-secret",
            );
        });

        app.post("/json", (_req, res) => {
            res.status(200).json({
                success: true,
            });
        });

        app.use(notFoundHandler);
        app.use(errorHandler);
    });

    it("should return 400 for invalid request data", async () => {
        const response = await request(app)
            .get("/validation-error");

        expect(response.status).toBe(400);

        expect(response.body).toEqual({
            error: {
                code: "VALIDATION_ERROR",
                message: "Invalid request data",
            },
        });
    });

    it("should return 401 for unauthorized requests", async () => {
        const response = await request(app)
            .get("/unauthorized");

        expect(response.status).toBe(401);

        expect(response.body).toEqual({
            error: {
                code: "UNAUTHORIZED",
                message: "Authentication required",
            },
        });
    });

    it("should return 403 for forbidden operations", async () => {
        const response = await request(app)
            .get("/forbidden");

        expect(response.status).toBe(403);

        expect(response.body).toEqual({
            error: {
                code: "FORBIDDEN",
                message: "Insufficient permissions",
            },
        });
    });

    it("should return 404 when a resource is not found", async () => {
        const response = await request(app)
            .get("/not-found");

        expect(response.status).toBe(404);

        expect(response.body).toEqual({
            error: {
                code: "NOT_FOUND",
                message: "Resource not found",
            },
        });
    });

    it("should return 409 for business rule conflicts", async () => {
        const response = await request(app)
            .get("/conflict");

        expect(response.status).toBe(409);

        expect(response.body).toEqual({
            error: {
                code: "CONFLICT",
                message: "Operation conflicts with existing data",
            },
        });
    });

    it("should return 409 for duplicate email errors", async () => {
        const response = await request(app)
            .get("/duplicate-email");

        expect(response.status).toBe(409);

        expect(response.body).toEqual({
            error: {
                code: "DUPLICATE_EMAIL",
                message: "Email address is already registered",
            },
        });
    });

    it("should return 500 for unexpected errors", async () => {
        const response = await request(app)
            .get("/unexpected-error");

        expect(response.status).toBe(500);

        expect(response.body).toEqual({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "An unexpected error occurred",
            },
        });
    });

    it("should not expose sensitive internal error details", async () => {
        const response = await request(app)
            .get("/sensitive-error");

        expect(response.status).toBe(500);

        expect(response.text).not.toContain(
            "/private/database.sqlite",
        );

        expect(response.text).not.toContain("test-secret");

        expect(response.body).not.toHaveProperty("stack");

        expect(response.body.error).not.toHaveProperty("stack");

        expect(response.body).toEqual({
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "An unexpected error occurred",
            },
        });
    });

    it("should return 400 for malformed JSON", async () => {
        const response = await request(app)
            .post("/json")
            .set("Content-Type", "application/json")
            .send('{"name":');

        expect(response.status).toBe(400);

        expect(response.body).toEqual({
            error: {
                code: "VALIDATION_ERROR",
                message: "Invalid JSON request body",
            },
        });
    });

    it("should return 404 for nonexistent endpoints", async () => {
        const response = await request(app)
            .get("/unknown-endpoint");

        expect(response.status).toBe(404);

        expect(response.body).toEqual({
            error: {
                code: "NOT_FOUND",
                message: "Route not found",
            },
        });
    });
});

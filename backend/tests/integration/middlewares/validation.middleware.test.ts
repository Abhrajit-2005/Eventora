
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import express, { type Express } from "express";

import request from "supertest";

import { z } from "zod";

import { validateBody } from "../../../src/middlewares/validation.middleware.ts";

import {
    errorHandler,
    notFoundHandler,
} from "../../../src/middlewares/error.middleware.js";

describe("Request validation middleware", () => {
    let app: Express;

    const controller = vi.fn();

    const schema = z.object({
        name: z.string().trim().min(2),
        quantity: z.number().int().positive(),
    }).strict();

    beforeEach(() => {
        controller.mockReset();

        app = express();

        app.use(express.json());

        app.post(
            "/test",
            validateBody(schema),
            (req, res) => {
                controller(req.body);

                res.status(200).json(req.body);
            },
        );

        app.use(notFoundHandler);

        app.use(errorHandler);
    });

    it("should allow valid request data to reach the controller", async () => {
        const input = {
            name: "Alice",
            quantity: 2,
        };

        const response = await request(app)
            .post("/test")
            .send(input);

        expect(response.status).toBe(200);

        expect(response.body).toEqual(input);

        expect(controller).toHaveBeenCalledOnce();

        expect(controller).toHaveBeenCalledWith(input);
    });

    it("should forward normalized data to the controller", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "  Alice  ",
                quantity: 2,
            });

        expect(response.status).toBe(200);

        expect(response.body).toEqual({
            name: "Alice",
            quantity: 2,
        });

        expect(controller).toHaveBeenCalledWith({
            name: "Alice",
            quantity: 2,
        });
    });

    it("should reject invalid request bodies", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "",
                quantity: -1,
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(
            "VALIDATION_ERROR",
        );

        expect(response.body.error.message).toEqual(
            expect.any(String),
        );

        expect(controller).not.toHaveBeenCalled();
    });

    it("should provide readable field-level validation messages", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "",
                quantity: -1,
            });

        expect(response.status).toBe(400);

        expect(response.body.error.message)
            .toContain("name");

        expect(response.body.error.message)
            .toContain("quantity");

        expect(controller).not.toHaveBeenCalled();
    });

    it("should reject missing required fields", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "Alice",
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(
            "VALIDATION_ERROR",
        );

        expect(controller).not.toHaveBeenCalled();
    });

    it("should reject unexpected request fields", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "Alice",
                quantity: 2,
                role: "admin",
            });

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(
            "VALIDATION_ERROR",
        );

        expect(controller).not.toHaveBeenCalled();
    });

    it("should reject incorrect field types without coercion", async () => {
        const response = await request(app)
            .post("/test")
            .send({
                name: "Alice",
                quantity: "2",
            });

        expect(response.status).toBe(400);

        expect(controller).not.toHaveBeenCalled();
    });

    it("should reject an empty request body", async () => {
        const response = await request(app)
            .post("/test")
            .set("Content-Type", "application/json");

        expect(response.status).toBe(400);

        expect(response.body.error.code).toBe(
            "VALIDATION_ERROR",
        );

        expect(controller).not.toHaveBeenCalled();
    });

    it("should preserve centralized malformed JSON handling", async () => {
        const response = await request(app)
            .post("/test")
            .set("Content-Type", "application/json")
            .send('{"name":');

        expect(response.status).toBe(400);

        expect(response.body).toEqual({
            error: {
                code: "VALIDATION_ERROR",
                message: "Invalid JSON request body",
            },
        });

        expect(controller).not.toHaveBeenCalled();
    });
});

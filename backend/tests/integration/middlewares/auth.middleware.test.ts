
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import express, { type Express } from "express";

import request from "supertest";
import jwt from "jsonwebtoken";

import { JwtTokenService } from "../../../src/utils/jwt-token-service.js";

import { authenticate } from "../../../src/middlewares/auth.middleware.ts";

import { requireRole } from "../../../src/middlewares/authorization.middleware.ts";

import {
    errorHandler,
    notFoundHandler,
} from "../../../src/middlewares/error.middleware.js";

describe("Authentication and authorization middleware", () => {
    const secret =
        "test-only-rbac-secret-at-least-32-bytes";

    let app: Express;

    let tokenService: JwtTokenService;

    let customerToken: string;

    let adminToken: string;

    const protectedController = vi.fn();

    const adminController = vi.fn();

    const unauthorizedResponse = {
        error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
        },
    };

    const forbiddenResponse = {
        error: {
            code: "FORBIDDEN",
            message: "Insufficient permissions",
        },
    };

    beforeEach(() => {
        vi.clearAllMocks();

        tokenService = new JwtTokenService(
            secret,
            3600,
        );

        customerToken = tokenService.sign({
            userId: 10,
            role: "customer",
        });

        adminToken = tokenService.sign({
            userId: 1,
            role: "admin",
        });

        app = express();

        app.use(express.json());

        app.post(
            "/protected",
            authenticate(tokenService),
            (req, res) => {
                protectedController(req.auth);

                res.status(200).json({
                    auth: req.auth,
                });
            },
        );

        app.post(
            "/admin",
            authenticate(tokenService),
            requireRole("admin"),
            (req, res) => {
                adminController(req.auth);

                res.status(200).json({
                    auth: req.auth,
                });
            },
        );

        // Verify that authorization fails securely even
        // if authentication middleware is accidentally omitted.

        app.get(
            "/authorization-only",
            requireRole("admin"),
            (_req, res) => {
                res.status(200).json({
                    success: true,
                });
            },
        );

        app.use(notFoundHandler);
        app.use(errorHandler);
    });

    describe("Authentication failures", () => {
        it("should reject requests without an Authorization header", async () => {
            const response = await request(app)
                .post("/protected");

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(protectedController)
                .not.toHaveBeenCalled();
        });

        it.each([
            "Basic abc123",
            "Bearer",
            "Bearer invalid extra",
            "Token abc123",
            "invalid-token",
        ])(
            "should reject malformed Authorization header: %s",
            async (authorization) => {
                const response = await request(app)
                    .post("/protected")
                    .set("Authorization", authorization);

                expect(response.status).toBe(401);

                expect(response.body).toEqual(
                    unauthorizedResponse,
                );

                expect(protectedController)
                    .not.toHaveBeenCalled();
            },
        );

        it("should reject malformed JWT tokens", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    "Bearer abc.def.ghi",
                );

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(protectedController)
                .not.toHaveBeenCalled();
        });

        it("should reject tokens signed with a different secret", async () => {
            const token = jwt.sign(
                { role: "admin" },
                "another-secret-at-least-32-bytes-long",
                {
                    algorithm: "HS256",
                    subject: "1",
                    expiresIn: 3600,
                },
            );

            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${token}`,
                );

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(protectedController)
                .not.toHaveBeenCalled();
        });

        it("should reject expired JWT tokens", async () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "10",
                    expiresIn: -1,
                },
            );

            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${token}`,
                );

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(protectedController)
                .not.toHaveBeenCalled();
        });

        it("should reject tokens with tampered role claims", async () => {
            const [header, payload, signature] =
                customerToken.split(".");

            const decoded = JSON.parse(
                Buffer.from(
                    payload!,
                    "base64url",
                ).toString("utf8"),
            );

            decoded.role = "admin";

            const modifiedPayload = Buffer.from(
                JSON.stringify(decoded),
            ).toString("base64url");

            const tamperedToken =
                `${header}.${modifiedPayload}.${signature}`;

            const response = await request(app)
                .post("/admin")
                .set(
                    "Authorization",
                    `Bearer ${tamperedToken}`,
                );

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(adminController)
                .not.toHaveBeenCalled();
        });

        it("should reject correctly signed tokens with invalid roles", async () => {
            const token = jwt.sign(
                { role: "superadmin" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "1",
                    expiresIn: 3600,
                },
            );

            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${token}`,
                );

            expect(response.status).toBe(401);

            expect(protectedController)
                .not.toHaveBeenCalled();
        });

        it("should reject correctly signed tokens with invalid user identifiers", async () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "-1",
                    expiresIn: 3600,
                },
            );

            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${token}`,
                );

            expect(response.status).toBe(401);

            expect(protectedController)
                .not.toHaveBeenCalled();
        });
    });

    describe("Successful authentication", () => {
        it("should authenticate a customer and attach their identity", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${customerToken}`,
                );

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                auth: {
                    userId: 10,
                    role: "customer",
                },
            });

            expect(protectedController)
                .toHaveBeenCalledExactlyOnceWith({
                    userId: 10,
                    role: "customer",
                });
        });

        it("should authenticate an administrator", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${adminToken}`,
                );

            expect(response.status).toBe(200);

            expect(response.body.auth).toEqual({
                userId: 1,
                role: "admin",
            });
        });

        it("should accept a case-insensitive Bearer authentication scheme", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `bearer ${customerToken}`,
                );

            expect(response.status).toBe(200);

            expect(response.body.auth.userId).toBe(10);
        });

        it("should accept multiple spaces after the Bearer scheme", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer   ${customerToken}`,
                );

            expect(response.status).toBe(200);

            expect(response.body.auth.userId).toBe(10);
        });
    });

    describe("Role-based access control", () => {
        it("should reject unauthenticated administrator requests", async () => {
            const response = await request(app)
                .post("/admin");

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(adminController)
                .not.toHaveBeenCalled();
        });

        it("should reject customers accessing administrator-only routes", async () => {
            const response = await request(app)
                .post("/admin")
                .set(
                    "Authorization",
                    `Bearer ${customerToken}`,
                );

            expect(response.status).toBe(403);

            expect(response.body).toEqual(
                forbiddenResponse,
            );

            expect(adminController)
                .not.toHaveBeenCalled();
        });

        it("should allow administrators to access administrator-only routes", async () => {
            const response = await request(app)
                .post("/admin")
                .set(
                    "Authorization",
                    `Bearer ${adminToken}`,
                );

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                auth: {
                    userId: 1,
                    role: "admin",
                },
            });

            expect(adminController)
                .toHaveBeenCalledExactlyOnceWith({
                    userId: 1,
                    role: "admin",
                });
        });

        it("should reject authorization without an authenticated identity", async () => {
            const response = await request(app)
                .get("/authorization-only");

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );
        });
    });

    describe("Identity and privilege protection", () => {
        it("should not allow the request body to override authenticated identity", async () => {
            const response = await request(app)
                .post("/protected")
                .set(
                    "Authorization",
                    `Bearer ${customerToken}`,
                )
                .send({
                    userId: 999,
                    role: "admin",
                    auth: {
                        userId: 1,
                        role: "admin",
                    },
                });

            expect(response.status).toBe(200);

            expect(response.body.auth).toEqual({
                userId: 10,
                role: "customer",
            });
        });

        it("should prevent privilege escalation through request bodies", async () => {
            const response = await request(app)
                .post("/admin")
                .set(
                    "Authorization",
                    `Bearer ${customerToken}`,
                )
                .send({
                    userId: 1,
                    role: "admin",
                    isAdmin: true,
                    auth: {
                        userId: 1,
                        role: "admin",
                    },
                });

            expect(response.status).toBe(403);

            expect(response.body).toEqual(
                forbiddenResponse,
            );

            expect(adminController)
                .not.toHaveBeenCalled();
        });

        it("should not authenticate requests using body-provided identities", async () => {
            const response = await request(app)
                .post("/admin")
                .send({
                    userId: 1,
                    role: "admin",
                    auth: {
                        userId: 1,
                        role: "admin",
                    },
                });

            expect(response.status).toBe(401);

            expect(response.body).toEqual(
                unauthorizedResponse,
            );

            expect(adminController)
                .not.toHaveBeenCalled();
        });
    });
});

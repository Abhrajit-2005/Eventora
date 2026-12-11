
import {
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import jwt, { type JwtPayload } from "jsonwebtoken";

import { JwtTokenService } from "../../../src/utils/jwt-token-service.ts";

describe("JwtTokenService", () => {
    const secret =
        "test-only-jwt-secret-at-least-32-bytes-long";

    const expirationSeconds = 3600;

    let tokenService: JwtTokenService;

    beforeEach(() => {
        tokenService = new JwtTokenService(
            secret,
            expirationSeconds,
        );
    });

    describe("sign", () => {
        it("should generate a valid signed JWT", () => {
            const token = tokenService.sign({
                userId: 12,
                role: "customer",
            });

            expect(typeof token).toBe("string");

            expect(token.split(".")).toHaveLength(3);

            expect(() => {
                jwt.verify(token, secret, {
                    algorithms: ["HS256"],
                });
            }).not.toThrow();
        });

        it("should include the correct user identifier and role", () => {
            const token = tokenService.sign({
                userId: 12,
                role: "customer",
            });

            const payload = jwt.verify(
                token,
                secret,
            ) as JwtPayload;

            expect(payload.sub).toBe("12");

            expect(payload.role).toBe("customer");
        });

        it("should set the configured token expiration", () => {
            const token = tokenService.sign({
                userId: 12,
                role: "customer",
            });

            const payload = jwt.verify(
                token,
                secret,
            ) as JwtPayload;

            expect(payload.iat).toEqual(
                expect.any(Number),
            );

            expect(payload.exp).toEqual(
                expect.any(Number),
            );

            expect(
                payload.exp! - payload.iat!,
            ).toBe(expirationSeconds);
        });

        it("should never include sensitive user information", () => {
            const identity = {
                userId: 12,
                role: "customer" as const,
                email: "alice@example.com",
                password: "SecretPassword123!",
                passwordHash: "sensitive-password-hash",
            };

            const token = tokenService.sign(identity);

            const payload = jwt.verify(
                token,
                secret,
            ) as JwtPayload;

            expect(payload).not.toHaveProperty("email");

            expect(payload).not.toHaveProperty("password");

            expect(payload).not.toHaveProperty(
                "passwordHash",
            );

            expect(Object.keys(payload).sort()).toEqual([
                "exp",
                "iat",
                "role",
                "sub",
            ]);
        });
    });

    describe("verify", () => {
        it("should verify a valid customer token", () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "12",
                    expiresIn: expirationSeconds,
                },
            );

            expect(tokenService.verify(token)).toEqual({
                userId: 12,
                role: "customer",
            });
        });

        it("should verify a valid administrator token", () => {
            const token = jwt.sign(
                { role: "admin" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "1",
                    expiresIn: expirationSeconds,
                },
            );

            expect(tokenService.verify(token)).toEqual({
                userId: 1,
                role: "admin",
            });
        });

        it("should reject malformed tokens", () => {
            const tokens = [
                "",
                "invalid-token",
                "abc.def.ghi",
            ];

            for (const token of tokens) {
                expect(
                    tokenService.verify(token),
                ).toBeNull();
            }
        });

        it("should reject tokens signed using a different secret", () => {
            const token = jwt.sign(
                { role: "customer" },
                "another-test-secret-at-least-32-bytes-long",
                {
                    algorithm: "HS256",
                    subject: "12",
                    expiresIn: expirationSeconds,
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });

        it("should reject tampered tokens", () => {
            const token = tokenService.sign({
                userId: 12,
                role: "customer",
            });

            const [header, payload, signature] =
                token.split(".");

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

            expect(
                tokenService.verify(tamperedToken),
            ).toBeNull();
        });

        it("should reject expired tokens", () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "12",
                    expiresIn: -1,
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });

        it("should reject tokens without expiration", () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    subject: "12",
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });

        it("should reject unauthorized signing algorithms", () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS384",
                    subject: "12",
                    expiresIn: expirationSeconds,
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });

        it("should reject invalid roles", () => {
            const invalidRoles = [
                "superadmin",
                "guest",
                "",
                123,
                null,
            ];

            for (const role of invalidRoles) {
                const token = jwt.sign(
                    { role },
                    secret,
                    {
                        algorithm: "HS256",
                        subject: "12",
                        expiresIn: expirationSeconds,
                    },
                );

                expect(
                    tokenService.verify(token),
                ).toBeNull();
            }
        });

        it("should reject tokens without a role", () => {
            const token = jwt.sign(
                {},
                secret,
                {
                    algorithm: "HS256",
                    subject: "12",
                    expiresIn: expirationSeconds,
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });

        it("should reject invalid user identifiers", () => {
            const invalidIdentifiers = [
                "abc",
                "0",
                "-1",
                "1.5",
                "1e3",
                "001",
                "",
                "9007199254740992",
            ];

            for (const subject of invalidIdentifiers) {
                const token = jwt.sign(
                    { role: "customer" },
                    secret,
                    {
                        algorithm: "HS256",
                        subject,
                        expiresIn: expirationSeconds,
                    },
                );

                expect(
                    tokenService.verify(token),
                ).toBeNull();
            }
        });

        it("should reject tokens without a user identifier", () => {
            const token = jwt.sign(
                { role: "customer" },
                secret,
                {
                    algorithm: "HS256",
                    expiresIn: expirationSeconds,
                },
            );

            expect(
                tokenService.verify(token),
            ).toBeNull();
        });
    });

    describe("configuration", () => {
        it("should reject weak secret configurations", () => {
            const invalidSecrets = [
                "",
                "short-secret",
                " ".repeat(32),
            ];

            for (const invalidSecret of invalidSecrets) {
                expect(() => {
                    new JwtTokenService(
                        invalidSecret,
                        expirationSeconds,
                    );
                }).toThrow();
            }
        });

        it("should reject invalid expiration configurations", () => {
            const invalidExpirations = [
                0,
                -1,
                1.5,
                NaN,
                Infinity,
            ];

            for (const expiration of invalidExpirations) {
                expect(() => {
                    new JwtTokenService(
                        secret,
                        expiration,
                    );
                }).toThrow();
            }
        });
    });
});

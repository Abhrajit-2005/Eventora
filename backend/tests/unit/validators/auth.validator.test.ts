
import {
    describe,
    expect,
    it,
} from "vitest";

import {
    registerSchema,
    loginSchema,
} from "../../../src/validators/auth.validator.ts";

describe("Authentication validation schemas", () => {
    const validRegistration = {
        name: "Alice Johnson",
        email: "alice@example.com",
        password: "SecurePassword123!",
    };

    const validLogin = {
        email: validRegistration.email,
        password: validRegistration.password,
    };

    describe("registerSchema", () => {
        it("should accept valid registration data", () => {
            const result =
                registerSchema.safeParse(validRegistration);

            expect(result.success).toBe(true);

            if (result.success) {
                expect(result.data).toEqual(
                    validRegistration,
                );
            }
        });

        it("should normalize the name and email", () => {
            const result = registerSchema.parse({
                ...validRegistration,
                name: "  Alice Johnson  ",
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(result.name).toBe("Alice Johnson");

            expect(result.email).toBe(
                "alice@example.com",
            );
        });

        it("should reject missing required fields", () => {
            for (const field of [
                "name",
                "email",
                "password",
            ] as const) {
                const input: Partial<
                    typeof validRegistration
                > = {
                    ...validRegistration,
                };

                delete input[field];

                expect(
                    registerSchema.safeParse(input).success,
                ).toBe(false);
            }
        });

        it("should reject empty or whitespace-only names", () => {
            for (const name of ["", " ", "   "]) {
                expect(
                    registerSchema.safeParse({
                        ...validRegistration,
                        name,
                    }).success,
                ).toBe(false);
            }
        });

        it("should reject names outside the permitted length", () => {
            for (const name of ["A", "a".repeat(101)]) {
                expect(
                    registerSchema.safeParse({
                        ...validRegistration,
                        name,
                    }).success,
                ).toBe(false);
            }
        });

        it("should reject invalid email addresses", () => {
            const invalidEmails = [
                "",
                "alice",
                "alice@",
                "@example.com",
                "alice@example",
                "alice example@example.com",
            ];

            for (const email of invalidEmails) {
                expect(
                    registerSchema.safeParse({
                        ...validRegistration,
                        email,
                    }).success,
                ).toBe(false);
            }
        });

        it("should reject excessively long email addresses", () => {
            const email =
                "a".repeat(250) + "@example.com";

            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    email,
                }).success,
            ).toBe(false);
        });

        it("should reject passwords shorter than 8 characters", () => {
            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password: "Abc123",
                }).success,
            ).toBe(false);
        });

        it("should reject passwords without letters", () => {
            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password: "1234567890!",
                }).success,
            ).toBe(false);
        });

        it("should reject passwords without digits", () => {
            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password: "OnlyLetters!",
                }).success,
            ).toBe(false);
        });

        it("should accept passwords of exactly 72 ASCII bytes", () => {
            const password = "a".repeat(71) + "1";

            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password,
                }).success,
            ).toBe(true);
        });

        it("should reject passwords exceeding 72 ASCII bytes", () => {
            const password = "a".repeat(72) + "1";

            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password,
                }).success,
            ).toBe(false);
        });

        it("should accept Unicode passwords of exactly 72 bytes", () => {
            const password = "é".repeat(35) + "a1";

            expect(
                Buffer.byteLength(password, "utf8"),
            ).toBe(72);

            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password,
                }).success,
            ).toBe(true);
        });

        it("should reject Unicode passwords exceeding 72 bytes", () => {
            const password = "é".repeat(36) + "a1";

            expect(
                Buffer.byteLength(password, "utf8"),
            ).toBe(74);

            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    password,
                }).success,
            ).toBe(false);
        });

        it("should preserve password whitespace", () => {
            const password = "  SecurePassword123!  ";

            const result = registerSchema.parse({
                ...validRegistration,
                password,
            });

            expect(result.password).toBe(password);
        });

        it("should reject incorrect field types", () => {
            const invalidInputs = [
                {
                    ...validRegistration,
                    name: 123,
                },
                {
                    ...validRegistration,
                    email: true,
                },
                {
                    ...validRegistration,
                    password: 12345678,
                },
                {
                    ...validRegistration,
                    name: null,
                },
            ];

            for (const input of invalidInputs) {
                expect(
                    registerSchema.safeParse(input).success,
                ).toBe(false);
            }
        });

        it("should reject administrator privilege fields", () => {
            const invalidInputs = [
                {
                    ...validRegistration,
                    role: "admin",
                },
                {
                    ...validRegistration,
                    role: "customer",
                },
                {
                    ...validRegistration,
                    isAdmin: true,
                },
            ];

            for (const input of invalidInputs) {
                expect(
                    registerSchema.safeParse(input).success,
                ).toBe(false);
            }
        });

        it("should reject unexpected fields", () => {
            expect(
                registerSchema.safeParse({
                    ...validRegistration,
                    id: 1,
                    passwordHash: "injected-hash",
                    createdAt: "2026-12-01",
                }).success,
            ).toBe(false);
        });

        it("should reject invalid request body structures", () => {
            for (const input of [
                null,
                undefined,
                [],
                "invalid",
                123,
            ]) {
                expect(
                    registerSchema.safeParse(input).success,
                ).toBe(false);
            }
        });
    });

    describe("loginSchema", () => {
        it("should accept valid login credentials", () => {
            const result = loginSchema.parse(validLogin);

            expect(result).toEqual(validLogin);
        });

        it("should normalize login email", () => {
            const result = loginSchema.parse({
                ...validLogin,
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(result.email).toBe(
                "alice@example.com",
            );
        });

        it("should reject missing login fields", () => {
            expect(
                loginSchema.safeParse({
                    email: validLogin.email,
                }).success,
            ).toBe(false);

            expect(
                loginSchema.safeParse({
                    password: validLogin.password,
                }).success,
            ).toBe(false);
        });

        it("should reject invalid email addresses", () => {
            expect(
                loginSchema.safeParse({
                    ...validLogin,
                    email: "invalid-email",
                }).success,
            ).toBe(false);
        });

        it("should reject empty passwords", () => {
            expect(
                loginSchema.safeParse({
                    ...validLogin,
                    password: "",
                }).success,
            ).toBe(false);
        });

        it("should not enforce registration password strength rules", () => {
            const result = loginSchema.safeParse({
                ...validLogin,
                password: "oldpass",
            });

            expect(result.success).toBe(true);
        });

        it("should accept passwords of exactly 72 bytes", () => {
            expect(
                loginSchema.safeParse({
                    ...validLogin,
                    password: "a".repeat(72),
                }).success,
            ).toBe(true);
        });

        it("should reject passwords exceeding 72 bytes", () => {
            for (const password of [
                "a".repeat(73),
                "é".repeat(37),
            ]) {
                expect(
                    loginSchema.safeParse({
                        ...validLogin,
                        password,
                    }).success,
                ).toBe(false);
            }
        });

        it("should preserve password whitespace", () => {
            const password = "  MyPassword123  ";

            const result = loginSchema.parse({
                ...validLogin,
                password,
            });

            expect(result.password).toBe(password);
        });

        it("should reject incorrect field types", () => {
            expect(
                loginSchema.safeParse({
                    ...validLogin,
                    password: 12345678,
                }).success,
            ).toBe(false);
        });

        it("should reject unexpected identity and role fields", () => {
            expect(
                loginSchema.safeParse({
                    ...validLogin,
                    role: "admin",
                    userId: 1,
                }).success,
            ).toBe(false);
        });
    });
});

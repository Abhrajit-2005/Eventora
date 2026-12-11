
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import request from "supertest";
import bcrypt from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";

import {
    createApplication,
    type ApplicationContext,
} from "../../../src/bootstrap.js";

import { createTestDatabase } from "../../helpers/testDatabase.js";

describe("Authentication REST API", () => {
    const jwtSecret =
        "test-only-auth-api-secret-at-least-32-bytes";

    const registrationInput = {
        name: "Alice Johnson",
        email: "alice@example.com",
        password: "SecurePassword123!",
    };

    const loginInput = {
        email: registrationInput.email,
        password: registrationInput.password,
    };

    let testDatabase: ReturnType<typeof createTestDatabase>;

    let context: ApplicationContext | undefined;

    beforeEach(() => {
        vi.stubEnv("JWT_SECRET", jwtSecret);
        vi.stubEnv("JWT_EXPIRES_IN", "2h");
        vi.stubEnv("BCRYPT_SALT_ROUNDS", "4");

        testDatabase = createTestDatabase();

        context = createApplication(
            testDatabase.databasePath,
        );
    });

    afterEach(() => {
        try {
            context?.database.close();
        } finally {
            context = undefined;

            try {
                testDatabase?.cleanup();
            } finally {
                vi.unstubAllEnvs();
            }
        }
    });

    function register(
        input: Record<string, unknown> = registrationInput,
    ) {
        return request(context!.app)
            .post("/api/auth/register")
            .send(input);
    }

    function login(
        input: Record<string, unknown> = loginInput,
    ) {
        return request(context!.app)
            .post("/api/auth/login")
            .send(input);
    }

    async function registerCustomer() {
        const response = await register();

        expect(response.status).toBe(201);

        return response.body.user;
    }

    function countUsers(): number {
        const row = context!.database
            .prepare("SELECT COUNT(*) AS count FROM users")
            .get();

        return Number(row?.count);
    }

    describe("POST /api/auth/register", () => {
        it("should successfully register a customer", async () => {
            const response = await register();

            expect(response.status).toBe(201);

            expect(response.body).toEqual({
                user: {
                    id: expect.any(Number),
                    name: registrationInput.name,
                    email: registrationInput.email,
                    role: "customer",
                    createdAt: expect.any(String),
                },
            });

            expect(countUsers()).toBe(1);

            expect(response.body.user)
                .not.toHaveProperty("passwordHash");

            expect(response.body.user)
                .not.toHaveProperty("password");
        });

        it("should persist a bcrypt password hash instead of plaintext", async () => {
            const response = await register();

            expect(response.status).toBe(201);

            const row = context!.database
                .prepare(`
                    SELECT password_hash
                    FROM users
                    WHERE email = ?
                `)
                .get(registrationInput.email);

            const passwordHash =
                String(row?.password_hash);

            expect(passwordHash)
                .not.toBe(registrationInput.password);

            expect(passwordHash).toHaveLength(60);

            expect(bcrypt.getRounds(passwordHash))
                .toBe(4);

            expect(
                await bcrypt.compare(
                    registrationInput.password,
                    passwordHash,
                ),
            ).toBe(true);

            expect(response.text)
                .not.toContain(passwordHash);
        });

        it("should normalize registration name and email", async () => {
            const response = await register({
                ...registrationInput,
                name: "  Alice Johnson  ",
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(response.status).toBe(201);

            expect(response.body.user.name)
                .toBe("Alice Johnson");

            expect(response.body.user.email)
                .toBe("alice@example.com");

            const row = context!.database
                .prepare("SELECT name, email FROM users")
                .get();

            expect(row).toEqual({
                name: "Alice Johnson",
                email: "alice@example.com",
            });
        });

        it("should reject duplicate email registration", async () => {
            await registerCustomer();

            const response = await register();

            expect(response.status).toBe(409);

            expect(response.body).toEqual({
                error: {
                    code: "DUPLICATE_EMAIL",
                    message: "Email address is already registered",
                },
            });

            expect(countUsers()).toBe(1);
        });

        it("should reject duplicate emails with different casing", async () => {
            await registerCustomer();

            const response = await register({
                ...registrationInput,
                email: "ALICE@EXAMPLE.COM",
            });

            expect(response.status).toBe(409);

            expect(response.body.error.code)
                .toBe("DUPLICATE_EMAIL");

            expect(countUsers()).toBe(1);
        });

        it("should handle concurrent duplicate registrations safely", async () => {
            const responses = await Promise.all([
                register(),
                register(),
            ]);

            const statuses = responses
                .map((response) => response.status)
                .sort((a, b) => a - b);

            expect(statuses).toEqual([201, 409]);

            expect(countUsers()).toBe(1);
        });

        it("should reject invalid registration data", async () => {
            const invalidInputs = [
                {},
                {
                    ...registrationInput,
                    name: "",
                },
                {
                    ...registrationInput,
                    email: "invalid-email",
                },
                {
                    ...registrationInput,
                    password: "weak",
                },
                {
                    ...registrationInput,
                    password: "a".repeat(72) + "1",
                },
                {
                    ...registrationInput,
                    name: 123,
                },
            ];

            for (const input of invalidInputs) {
                const response = await register(input);

                expect(response.status).toBe(400);

                expect(response.body.error.code)
                    .toBe("VALIDATION_ERROR");
            }

            expect(countUsers()).toBe(0);
        });

        it("should prevent administrator privilege escalation", async () => {
            const response = await register({
                ...registrationInput,
                role: "admin",
            });

            expect(response.status).toBe(400);

            expect(response.body.error.code)
                .toBe("VALIDATION_ERROR");

            expect(countUsers()).toBe(0);
        });
    });

    describe("POST /api/auth/login", () => {
        it("should successfully log in a customer", async () => {
            const user = await registerCustomer();

            const response = await login();

            expect(response.status).toBe(200);

            expect(response.body).toEqual({
                user,
                token: expect.any(String),
            });

            expect(response.body.token.split("."))
                .toHaveLength(3);

            expect(response.body.user)
                .not.toHaveProperty("passwordHash");

            expect(response.body.user)
                .not.toHaveProperty("password");
        });

        it("should generate a valid JWT with configured expiration", async () => {
            const user = await registerCustomer();

            const response = await login();

            expect(response.status).toBe(200);

            const payload = jwt.verify(
                response.body.token,
                jwtSecret,
                {
                    algorithms: ["HS256"],
                },
            ) as JwtPayload;

            expect(payload.sub).toBe(String(user.id));

            expect(payload.role).toBe("customer");

            expect(payload.iat)
                .toEqual(expect.any(Number));

            expect(payload.exp)
                .toEqual(expect.any(Number));

            expect(payload.exp! - payload.iat!)
                .toBe(7200);

            expect(Object.keys(payload).sort())
                .toEqual([
                    "exp",
                    "iat",
                    "role",
                    "sub",
                ]);
        });

        it("should normalize email during login", async () => {
            await registerCustomer();

            const response = await login({
                ...loginInput,
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(response.status).toBe(200);

            expect(response.body.user.email)
                .toBe(registrationInput.email);
        });

        it("should successfully log in an administrator", async () => {
            const passwordHash = await bcrypt.hash(
                "AdminPassword123!",
                4,
            );

            context!.database.prepare(`
                INSERT INTO users (
                    name,
                    email,
                    password_hash,
                    role,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?)
            `).run(
                "Administrator",
                "admin@example.com",
                passwordHash,
                "admin",
                new Date().toISOString(),
            );

            const response = await login({
                email: "admin@example.com",
                password: "AdminPassword123!",
            });

            expect(response.status).toBe(200);

            expect(response.body.user.role)
                .toBe("admin");

            const payload = jwt.verify(
                response.body.token,
                jwtSecret,
                {
                    algorithms: ["HS256"],
                },
            ) as JwtPayload;

            expect(payload.role).toBe("admin");
        });

        it("should return identical errors for invalid credentials", async () => {
            await registerCustomer();

            const wrongPassword = await login({
                ...loginInput,
                password: "WrongPassword123!",
            });

            const unknownEmail = await login({
                ...loginInput,
                email: "unknown@example.com",
            });

            expect(wrongPassword.status).toBe(401);
            expect(unknownEmail.status).toBe(401);

            expect(wrongPassword.body).toEqual({
                error: {
                    code: "UNAUTHORIZED",
                    message: "Invalid email or password",
                },
            });

            expect(unknownEmail.body)
                .toEqual(wrongPassword.body);

            expect(wrongPassword.body)
                .not.toHaveProperty("token");

            expect(unknownEmail.body)
                .not.toHaveProperty("token");
        });

        it("should reject invalid login request bodies", async () => {
            const invalidInputs = [
                {},
                {
                    email: loginInput.email,
                },
                {
                    ...loginInput,
                    email: "invalid-email",
                },
                {
                    ...loginInput,
                    password: "",
                },
                {
                    ...loginInput,
                    password: 12345,
                },
                {
                    ...loginInput,
                    password: "a".repeat(73),
                },
            ];

            for (const input of invalidInputs) {
                const response = await login(input);

                expect(response.status).toBe(400);

                expect(response.body.error.code)
                    .toBe("VALIDATION_ERROR");
            }
        });

        it("should reject unexpected identity and role fields", async () => {
            await registerCustomer();

            const response = await login({
                ...loginInput,
                role: "admin",
                userId: 999,
            });

            expect(response.status).toBe(400);

            expect(response.body.error.code)
                .toBe("VALIDATION_ERROR");

            expect(response.body)
                .not.toHaveProperty("token");
        });
    });

    describe("Application integration", () => {
        it("should preserve registered users after restarting the application", async () => {
            const user = await registerCustomer();

            context!.database.close();

            context = undefined;

            context = createApplication(
                testDatabase.databasePath,
            );

            const response = await login();

            expect(response.status).toBe(200);

            expect(response.body.user).toEqual(user);

            expect(countUsers()).toBe(1);
        });

        it("should handle malformed JSON consistently", async () => {
            const response = await request(context!.app)
                .post("/api/auth/register")
                .set("Content-Type", "application/json")
                .send('{"name":');

            expect(response.status).toBe(400);

            expect(response.body).toEqual({
                error: {
                    code: "VALIDATION_ERROR",
                    message: "Invalid JSON request body",
                },
            });

            expect(countUsers()).toBe(0);
        });

        it("should handle unknown routes and preserve security headers", async () => {
            const response = await request(context!.app)
                .get("/api/unknown");

            expect(response.status).toBe(404);

            expect(response.body).toEqual({
                error: {
                    code: "NOT_FOUND",
                    message: "Route not found",
                },
            });

            expect(
                response.headers["x-content-type-options"],
            ).toBe("nosniff");
        });
    });
});

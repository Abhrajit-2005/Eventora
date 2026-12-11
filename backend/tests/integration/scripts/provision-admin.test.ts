
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import bcrypt from "bcryptjs";

import { existsSync } from "node:fs";

import { openDatabase } from "../../../src/database/connection.js";

import { initializeDatabase } from "../../../src/database/initialize.js";

import { SQLiteUserRepository } from "../../../src/repositories/sqlite-user.repository.js";

import { provisionAdmin } from "../../../src/scripts/provision-admin.ts";

import { createTestDatabase } from "../../helpers/testDatabase.js";

describe("Administrator provisioning", () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;

    const adminEnv: NodeJS.ProcessEnv = {
        ADMIN_NAME: "System Administrator",
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "AdminPassword123!",
        BCRYPT_SALT_ROUNDS: "4",
        NODE_ENV: "test",
    };

    beforeEach(() => {
        testDatabase = createTestDatabase();
    });

    afterEach(() => {
        testDatabase.cleanup();
    });

    function provision(
        env: NodeJS.ProcessEnv = adminEnv,
    ) {
        return provisionAdmin(
            testDatabase.databasePath,
            env,
        );
    }

    function findUser(email: string) {
        const database = openDatabase(
            testDatabase.databasePath,
        );

        try {
            const repository =
                new SQLiteUserRepository(database);

            return repository.findByEmail(email);
        } finally {
            database.close();
        }
    }

    function countUsers(): number {
        const database = openDatabase(
            testDatabase.databasePath,
        );

        try {
            const row = database
                .prepare(
                    "SELECT COUNT(*) AS count FROM users",
                )
                .get();

            return Number(row?.count);
        } finally {
            database.close();
        }
    }

    describe("Successful provisioning", () => {
        it("should successfully provision an administrator", async () => {
            const result = await provision();

            expect(result).toEqual({
                status: "created",
                userId: expect.any(Number),
            });

            const user = findUser("admin@example.com");

            expect(user).toMatchObject({
                id: result.userId,
                name: "System Administrator",
                email: "admin@example.com",
                role: "admin",
            });

            expect(countUsers()).toBe(1);
        });

        it("should store a valid bcrypt password hash", async () => {
            await provision();

            const user = findUser("admin@example.com");

            expect(user).not.toBeNull();

            expect(user!.passwordHash)
                .not.toBe(adminEnv.ADMIN_PASSWORD);

            expect(user!.passwordHash).toHaveLength(60);

            expect(
                bcrypt.getRounds(user!.passwordHash),
            ).toBe(4);

            expect(
                await bcrypt.compare(
                    adminEnv.ADMIN_PASSWORD!,
                    user!.passwordHash,
                ),
            ).toBe(true);
        });

        it("should normalize administrator name and email", async () => {
            await provision({
                ...adminEnv,
                ADMIN_NAME: "  System Administrator  ",
                ADMIN_EMAIL: "  ADMIN@EXAMPLE.COM  ",
            });

            const user = findUser("admin@example.com");

            expect(user?.name)
                .toBe("System Administrator");

            expect(user?.email)
                .toBe("admin@example.com");
        });

        it("should persist the administrator after reopening the database", async () => {
            const result = await provision();

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(true);

            const database = openDatabase(
                testDatabase.databasePath,
            );

            try {
                const repository =
                    new SQLiteUserRepository(database);

                const user = repository.findById(
                    result.userId,
                );

                expect(user?.role).toBe("admin");

                expect(user?.email)
                    .toBe("admin@example.com");

                expect(
                    new Date(user!.createdAt).toISOString(),
                ).toBe(user!.createdAt);
            } finally {
                database.close();
            }
        });
    });

    describe("Idempotency and account protection", () => {
        it("should support safe repeated execution", async () => {
            const first = await provision();

            const second = await provision();

            expect(first.status).toBe("created");

            expect(second).toEqual({
                status: "already_exists",
                userId: first.userId,
            });

            expect(countUsers()).toBe(1);
        });

        it("should recognize existing administrator emails regardless of casing", async () => {
            const first = await provision();

            const second = await provision({
                ...adminEnv,
                ADMIN_EMAIL: "ADMIN@EXAMPLE.COM",
            });

            expect(second).toEqual({
                status: "already_exists",
                userId: first.userId,
            });

            expect(countUsers()).toBe(1);
        });

        it("should never overwrite existing administrator credentials", async () => {
            await provision();

            const original = findUser(
                "admin@example.com",
            );

            const result = await provision({
                ...adminEnv,
                ADMIN_NAME: "Different Administrator",
                ADMIN_PASSWORD: "DifferentPassword123!",
            });

            const updated = findUser(
                "admin@example.com",
            );

            expect(result.status)
                .toBe("already_exists");

            expect(updated).toEqual(original);

            expect(
                await bcrypt.compare(
                    "DifferentPassword123!",
                    updated!.passwordHash,
                ),
            ).toBe(false);
        });

        it("should never automatically promote an existing customer", async () => {
            const database = openDatabase(
                testDatabase.databasePath,
            );

            const originalHash = await bcrypt.hash(
                "CustomerPassword123!",
                4,
            );

            try {
                initializeDatabase(database);

                const repository =
                    new SQLiteUserRepository(database);

                repository.create({
                    name: "Existing Customer",
                    email: "admin@example.com",
                    passwordHash: originalHash,
                    role: "customer",
                    createdAt: new Date().toISOString(),
                });
            } finally {
                database.close();
            }

            await expect(
                provision(),
            ).rejects.toThrow(/customer/i);

            const user = findUser(
                "admin@example.com",
            );

            expect(user?.role).toBe("customer");

            expect(user?.name)
                .toBe("Existing Customer");

            expect(user?.passwordHash)
                .toBe(originalHash);

            expect(countUsers()).toBe(1);
        });
    });

    describe("Environment validation", () => {
        it("should reject missing administrator environment variables", async () => {
            for (const field of [
                "ADMIN_NAME",
                "ADMIN_EMAIL",
                "ADMIN_PASSWORD",
            ]) {
                const env = {
                    ...adminEnv,
                };

                delete env[field];

                await expect(
                    provision(env),
                ).rejects.toThrow();
            }

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });

        it("should reject invalid administrator names", async () => {
            for (const name of [
                "",
                "   ",
                "A",
                "a".repeat(101),
            ]) {
                await expect(
                    provision({
                        ...adminEnv,
                        ADMIN_NAME: name,
                    }),
                ).rejects.toThrow();
            }

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });

        it("should reject invalid administrator emails", async () => {
            for (const email of [
                "",
                "invalid-email",
                "admin@",
            ]) {
                await expect(
                    provision({
                        ...adminEnv,
                        ADMIN_EMAIL: email,
                    }),
                ).rejects.toThrow();
            }

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });

        it("should reject weak administrator passwords", async () => {
            for (const password of [
                "",
                "weak",
                "OnlyLetters",
                "123456789",
            ]) {
                await expect(
                    provision({
                        ...adminEnv,
                        ADMIN_PASSWORD: password,
                    }),
                ).rejects.toThrow();
            }

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });

        it("should reject passwords exceeding 72 UTF-8 bytes", async () => {
            for (const password of [
                "a".repeat(72) + "1",
                "é".repeat(36) + "a1",
            ]) {
                await expect(
                    provision({
                        ...adminEnv,
                        ADMIN_PASSWORD: password,
                    }),
                ).rejects.toThrow();
            }

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });

        it("should reject invalid bcrypt configurations", async () => {
            for (const rounds of [
                "0",
                "3",
                "4.5",
                "15",
                "32",
                "invalid",
            ]) {
                await expect(
                    provision({
                        ...adminEnv,
                        BCRYPT_SALT_ROUNDS: rounds,
                    }),
                ).rejects.toThrow();
            }

            await expect(
                provision({
                    ...adminEnv,
                    NODE_ENV: "production",
                    BCRYPT_SALT_ROUNDS: "4",
                }),
            ).rejects.toThrow();

            expect(
                existsSync(testDatabase.databasePath),
            ).toBe(false);
        });
    });

    describe("Security and concurrency", () => {
        it("should never expose sensitive credentials in the result", async () => {
            const result = await provision();

            const user = findUser(
                "admin@example.com",
            );

            expect(result)
                .not.toHaveProperty("password");

            expect(result)
                .not.toHaveProperty("passwordHash");

            expect(JSON.stringify(result))
                .not.toContain(adminEnv.ADMIN_PASSWORD!);

            expect(JSON.stringify(result))
                .not.toContain(user!.passwordHash);

            expect(Object.keys(result).sort())
                .toEqual(["status", "userId"]);
        });

        it("should handle concurrent provisioning safely", async () => {
            const results = await Promise.all([
                provision(),
                provision(),
            ]);

            const statuses = results
                .map((result) => result.status)
                .sort();

            expect(statuses).toEqual([
                "already_exists",
                "created",
            ]);

            expect(results[0]!.userId)
                .toBe(results[1]!.userId);

            expect(countUsers()).toBe(1);
        });
    });
});

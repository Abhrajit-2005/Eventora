
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import type { DatabaseSync } from "node:sqlite";

import { openDatabase } from "../../../src/database/connection.js";
import { initializeDatabase } from "../../../src/database/initialize.js";

import { SQLiteUserRepository } from "../../../src/repositories/sqlite-user.repository.ts";

import type { CreateUserInput } from "../../../src/models/user.model.js";

import { createTestDatabase } from "../../helpers/testDatabase.js";

describe("SQLiteUserRepository", () => {
    let testDatabase: ReturnType<typeof createTestDatabase>;
    let database: DatabaseSync;
    let repository: SQLiteUserRepository;

    const userInput: CreateUserInput = {
        name: "Alice Johnson",
        email: "alice@example.com",
        passwordHash: "test-password-hash",
        role: "customer",
        createdAt: "2026-12-01T10:00:00.000Z",
    };

    beforeEach(() => {
        testDatabase = createTestDatabase();

        database = openDatabase(testDatabase.databasePath);

        initializeDatabase(database);

        repository = new SQLiteUserRepository(database);
    });

    afterEach(() => {
        try {
            database.close();
        } finally {
            testDatabase.cleanup();
        }
    });

    describe("create", () => {
        it("should create a customer and return all domain fields", () => {
            const user = repository.create(userInput);

            expect(user).toEqual({
                id: expect.any(Number),
                ...userInput,
            });

            expect(user.id).toBeGreaterThan(0);

            const row = database
                .prepare("SELECT * FROM users WHERE id = ?")
                .get(user.id);

            expect(row).toEqual({
                id: user.id,
                name: userInput.name,
                email: userInput.email,
                password_hash: userInput.passwordHash,
                role: userInput.role,
                created_at: userInput.createdAt,
            });
        });

        it("should create a user with the admin role", () => {
            const user = repository.create({
                ...userInput,
                email: "admin@example.com",
                role: "admin",
            });

            expect(user.role).toBe("admin");

            expect(repository.findById(user.id)).toEqual(user);
        });

        it("should reject duplicate email addresses", () => {
            const original = repository.create(userInput);

            expect(() => {
                repository.create({
                    ...userInput,
                    name: "Another User",
                });
            }).toThrow();

            expect(
                repository.findByEmail(userInput.email),
            ).toEqual(original);

            const row = database
                .prepare("SELECT COUNT(*) AS count FROM users")
                .get();

            expect(row?.count).toBe(1);
        });

        it("should reject duplicate emails with different casing", () => {
            repository.create(userInput);

            expect(() => {
                repository.create({
                    ...userInput,
                    email: "ALICE@EXAMPLE.COM",
                });
            }).toThrow();

            const row = database
                .prepare("SELECT COUNT(*) AS count FROM users")
                .get();

            expect(row?.count).toBe(1);
        });
    });

    describe("findById", () => {
        it("should find an existing user by ID", () => {
            const created = repository.create(userInput);

            const found = repository.findById(created.id);

            expect(found).toEqual(created);
        });

        it("should return null for a nonexistent user ID", () => {
            const created = repository.create(userInput);

            const found = repository.findById(created.id + 100);

            expect(found).toBeNull();
        });
    });

    describe("findByEmail", () => {
        it("should find an existing user by email", () => {
            const created = repository.create(userInput);

            const found = repository.findByEmail(userInput.email);

            expect(found).toEqual(created);
        });

        it("should find users regardless of email casing", () => {
            const created = repository.create(userInput);

            const found = repository.findByEmail(
                "ALICE@EXAMPLE.COM",
            );

            expect(found).toEqual(created);
        });

        it("should return null for a nonexistent email", () => {
            repository.create(userInput);

            const found = repository.findByEmail(
                "unknown@example.com",
            );

            expect(found).toBeNull();
        });
    });

    describe("persistence", () => {
        it("should preserve users after reopening the database", () => {
            const created = repository.create(userInput);

            database.close();

            database = openDatabase(testDatabase.databasePath);

            initializeDatabase(database);

            repository = new SQLiteUserRepository(database);

            expect(repository.findById(created.id)).toEqual(
                created,
            );

            expect(
                repository.findByEmail(created.email),
            ).toEqual(created);
        });
    });
});

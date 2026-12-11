
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { openDatabase } from "../database/connection.js";

import { initializeDatabase } from "../database/initialize.js";

import { SQLiteUserRepository } from "../repositories/sqlite-user.repository.js";

import { BcryptPasswordHasher } from "../utils/bcrypt-password-hasher.js";

import { loadBcryptSaltRounds } from "../config/auth.config.js";

import { registerSchema } from "../validators/auth.validator.js";

import { DuplicateEmailError } from "../errors/duplicate-email.error.js";

import type { User } from "../models/user.model.js";

export interface AdminProvisionResult {
    status: "created" | "already_exists";
    userId: number;
}

function handleExistingUser(
    user: User,
): AdminProvisionResult {
    if (user.role !== "admin") {
        throw new Error(
            "Cannot provision administrator: email belongs to an existing customer",
        );
    }

    return {
        status: "already_exists",
        userId: user.id,
    };
}

export async function provisionAdmin(
    databasePath: string,
    env: NodeJS.ProcessEnv = process.env,
): Promise<AdminProvisionResult> {
    const validation = registerSchema.safeParse({
        name: env.ADMIN_NAME,
        email: env.ADMIN_EMAIL,
        password: env.ADMIN_PASSWORD,
    });

    if (!validation.success) {
        throw new Error(
            "Invalid administrator environment configuration",
        );
    }

    const input = validation.data;

    const saltRounds = loadBcryptSaltRounds(env);

    const passwordHasher =
        new BcryptPasswordHasher(saltRounds);

    mkdirSync(dirname(databasePath), {
        recursive: true,
    });

    const database = openDatabase(databasePath);

    try {
        initializeDatabase(database);

        const repository =
            new SQLiteUserRepository(database);

        const existingUser =
            repository.findByEmail(input.email);

        if (existingUser) {
            return handleExistingUser(existingUser);
        }

        const passwordHash =
            await passwordHasher.hash(input.password);

        try {
            const user = repository.create({
                name: input.name,
                email: input.email,
                passwordHash,
                role: "admin",
                createdAt: new Date().toISOString(),
            });

            return {
                status: "created",
                userId: user.id,
            };
        } catch (error) {
            if (!(error instanceof DuplicateEmailError)) {
                throw error;
            }

            const concurrentUser =
                repository.findByEmail(input.email);

            if (!concurrentUser) {
                throw error;
            }

            return handleExistingUser(concurrentUser);
        }
    } finally {
        database.close();
    }
}

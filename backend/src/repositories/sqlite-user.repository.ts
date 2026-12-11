import type {
    DatabaseSync,
    StatementSync,
} from "node:sqlite";

import type { UserRepository } from "../interfaces/user.repository.js";

import type {
    User,
    UserRole,
    CreateUserInput,
} from "../models/user.model.js";

import { DuplicateEmailError } from "../errors/duplicate-email.error.js";

type UserRow = {
    id: number;
    name: string;
    email: string;
    password_hash: string;
    role: UserRole;
    created_at: string;
};

export class SQLiteUserRepository implements UserRepository {
    private readonly createStatement: StatementSync;
    private readonly findByIdStatement: StatementSync;
    private readonly findByEmailStatement: StatementSync;

    constructor(database: DatabaseSync) {
        this.createStatement = database.prepare(`
            INSERT INTO users (
                name,
                email,
                password_hash,
                role,
                created_at
            )
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(email) DO NOTHING
            RETURNING
                id,
                name,
                email,
                password_hash,
                role,
                created_at
        `);

        this.findByIdStatement = database.prepare(`
            SELECT
                id,
                name,
                email,
                password_hash,
                role,
                created_at
            FROM users
            WHERE id = ?
        `);

        this.findByEmailStatement = database.prepare(`
            SELECT
                id,
                name,
                email,
                password_hash,
                role,
                created_at
            FROM users
            WHERE email = ?
        `);
    }

    create(input: CreateUserInput): User {
        const row = this.createStatement.get(
            input.name,
            input.email,
            input.passwordHash,
            input.role,
            input.createdAt,
        ) as UserRow | undefined;

        if (!row) {
            throw new DuplicateEmailError();
        }

        return this.toDomain(row);
    }

    findById(id: number): User | null {
        const row = this.findByIdStatement.get(
            id,
        ) as UserRow | undefined;

        return row ? this.toDomain(row) : null;
    }

    findByEmail(email: string): User | null {
        const row = this.findByEmailStatement.get(
            email,
        ) as UserRow | undefined;

        return row ? this.toDomain(row) : null;
    }

    private toDomain(row: UserRow): User {
        return {
            id: row.id,
            name: row.name,
            email: row.email,
            passwordHash: row.password_hash,
            role: row.role,
            createdAt: row.created_at,
        };
    }
}
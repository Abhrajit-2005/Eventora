import bcrypt from "bcryptjs";

import type { PasswordHasher } from "../interfaces/password-hasher.js";

const MAX_PASSWORD_BYTES = 72;
const MIN_SALT_ROUNDS = 4;
const MAX_SALT_ROUNDS = 31;
const DEFAULT_SALT_ROUNDS = 12;

export class BcryptPasswordHasher implements PasswordHasher {
    constructor(
        private readonly saltRounds: number = DEFAULT_SALT_ROUNDS,
    ) {
        if (
            !Number.isInteger(saltRounds) ||
            saltRounds < MIN_SALT_ROUNDS ||
            saltRounds > MAX_SALT_ROUNDS
        ) {
            throw new RangeError(
                "Salt rounds must be an integer between 4 and 31",
            );
        }
    }

    async hash(password: string): Promise<string> {
        if (this.exceedsByteLimit(password)) {
            throw new RangeError(
                "Password must not exceed 72 bytes",
            );
        }

        return bcrypt.hash(password, this.saltRounds);
    }

    async compare(
        password: string,
        passwordHash: string,
    ): Promise<boolean> {
        if (this.exceedsByteLimit(password)) {
            return false;
        }

        return bcrypt.compare(password, passwordHash);
    }

    private exceedsByteLimit(password: string): boolean {
        return (
            Buffer.byteLength(password, "utf8") >
            MAX_PASSWORD_BYTES
        );
    }
}
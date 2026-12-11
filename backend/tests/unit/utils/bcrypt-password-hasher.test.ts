import {
    beforeEach,
    describe,
    expect,
    it,
} from "vitest";

import bcrypt from "bcryptjs";

import { BcryptPasswordHasher } from "../../../src/utils/bcrypt-password-hasher";

describe("BcryptPasswordHasher", () => {
    let hasher: BcryptPasswordHasher;

    const password = "SecurePass123!";
    const saltRounds = 4;

    beforeEach(() => {
        hasher = new BcryptPasswordHasher(saltRounds);
    });

    describe("hash", () => {
        it("should generate a valid bcrypt password hash", async () => {
            const hash = await hasher.hash(password);

            expect(hash).not.toBe(password);

            expect(hash).toHaveLength(60);

            expect(bcrypt.getRounds(hash)).toBe(saltRounds);

            expect(
                await bcrypt.compare(password, hash),
            ).toBe(true);
        });

        it("should generate different hashes for the same password", async () => {
            const firstHash = await hasher.hash(password);

            const secondHash = await hasher.hash(password);

            expect(firstHash).not.toBe(secondHash);

            expect(
                await bcrypt.compare(password, firstHash),
            ).toBe(true);

            expect(
                await bcrypt.compare(password, secondHash),
            ).toBe(true);
        });

        it("should accept passwords of exactly 72 ASCII bytes", async () => {
            const validPassword = "a".repeat(72);

            const hash = await hasher.hash(validPassword);

            expect(
                await bcrypt.compare(validPassword, hash),
            ).toBe(true);
        });

        it("should reject passwords exceeding 72 ASCII bytes", async () => {
            const longPassword = "a".repeat(73);

            await expect(
                hasher.hash(longPassword),
            ).rejects.toThrow(/72 bytes/i);
        });

        it("should accept Unicode passwords of exactly 72 bytes", async () => {
            const validPassword = "é".repeat(36);

            expect(
                Buffer.byteLength(validPassword, "utf8"),
            ).toBe(72);

            const hash = await hasher.hash(validPassword);

            expect(
                await bcrypt.compare(validPassword, hash),
            ).toBe(true);
        });

        it("should reject Unicode passwords exceeding 72 bytes", async () => {
            const longPassword = "é".repeat(37);

            expect(
                Buffer.byteLength(longPassword, "utf8"),
            ).toBe(74);

            await expect(
                hasher.hash(longPassword),
            ).rejects.toThrow(/72 bytes/i);
        });
    });

    describe("compare", () => {
        it("should return true for the correct password", async () => {
            const hash = await bcrypt.hash(
                password,
                saltRounds,
            );

            const result = await hasher.compare(
                password,
                hash,
            );

            expect(result).toBe(true);
        });

        it("should return false for an incorrect password", async () => {
            const hash = await bcrypt.hash(
                password,
                saltRounds,
            );

            const result = await hasher.compare(
                "IncorrectPassword123!",
                hash,
            );

            expect(result).toBe(false);
        });

        it("should reject longer ASCII passwords with a matching prefix", async () => {
            const validPassword = "a".repeat(72);

            const hash = await bcrypt.hash(
                validPassword,
                saltRounds,
            );

            const result = await hasher.compare(
                validPassword + "extra",
                hash,
            );

            expect(result).toBe(false);
        });

        it("should reject longer Unicode passwords with a matching prefix", async () => {
            const validPassword = "é".repeat(36);

            const hash = await bcrypt.hash(
                validPassword,
                saltRounds,
            );

            const result = await hasher.compare(
                validPassword + "é",
                hash,
            );

            expect(result).toBe(false);
        });
    });

    describe("configuration", () => {
        it("should reject invalid salt-round configurations", () => {
            const invalidRounds = [
                -1,
                0,
                3,
                4.5,
                32,
                NaN,
                Infinity,
            ];

            for (const rounds of invalidRounds) {
                expect(() => {
                    new BcryptPasswordHasher(rounds);
                }).toThrow();
            }
        });
    });
});

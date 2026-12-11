
import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

import { AuthService } from "../../../src/services/auth.service.ts";

import type { UserRepository } from "../../../src/interfaces/user.repository.js";

import type { PasswordHasher } from "../../../src/interfaces/password-hasher.js";

import type { TokenService } from "../../../src/interfaces/token-service.js";

import type { User } from "../../../src/models/user.model.js";

import { AppError } from "../../../src/errors/app.error.js";

import { DuplicateEmailError } from "../../../src/errors/duplicate-email.error.js";

describe("AuthService", () => {
    const repository = {
        create: vi.fn<UserRepository["create"]>(),
        findById: vi.fn<UserRepository["findById"]>(),
        findByEmail: vi.fn<UserRepository["findByEmail"]>(),
    };

    const passwordHasher = {
        hash: vi.fn<PasswordHasher["hash"]>(),
        compare: vi.fn<PasswordHasher["compare"]>(),
    };

    const tokenService = {
        sign: vi.fn<TokenService["sign"]>(),
        verify: vi.fn<TokenService["verify"]>(),
    };

    const registerInput = {
        name: "Alice Johnson",
        email: "alice@example.com",
        password: "SecurePassword123!",
    };

    const loginInput = {
        email: registerInput.email,
        password: registerInput.password,
    };

    const storedUser: User = {
        id: 1,
        name: registerInput.name,
        email: registerInput.email,
        passwordHash: "hashed-password",
        role: "customer",
        createdAt: "2026-12-01T10:00:00.000Z",
    };

    const publicUser = {
        id: storedUser.id,
        name: storedUser.name,
        email: storedUser.email,
        role: storedUser.role,
        createdAt: storedUser.createdAt,
    };

    let authService: AuthService;

    beforeEach(() => {
        vi.resetAllMocks();

        repository.findByEmail.mockReturnValue(null);

        repository.create.mockImplementation((input) => ({
            id: storedUser.id,
            ...input,
        }));

        passwordHasher.hash.mockResolvedValue(
            storedUser.passwordHash,
        );

        passwordHasher.compare.mockResolvedValue(true);

        tokenService.sign.mockReturnValue("signed-jwt-token");

        authService = new AuthService(
            repository,
            passwordHasher,
            tokenService,
        );
    });

    describe("register", () => {
        it("should successfully register a customer", async () => {
            const result = await authService.register(
                registerInput,
            );

            expect(result).toEqual({
                id: storedUser.id,
                name: registerInput.name,
                email: registerInput.email,
                role: "customer",
                createdAt: expect.any(String),
            });

            expect(repository.create).toHaveBeenCalledTimes(1);
        });

        it("should normalize registration email and name", async () => {
            await authService.register({
                ...registerInput,
                name: "  Alice Johnson  ",
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(repository.findByEmail)
                .toHaveBeenCalledWith("alice@example.com");

            expect(repository.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: "Alice Johnson",
                    email: "alice@example.com",
                }),
            );
        });

        it("should store a password hash instead of plaintext", async () => {
            await authService.register(registerInput);

            expect(passwordHasher.hash).toHaveBeenCalledWith(
                registerInput.password,
            );

            expect(repository.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    passwordHash: "hashed-password",
                }),
            );

            const input = repository.create.mock.calls[0]![0];

            expect(input).not.toHaveProperty("password");

            expect(input.passwordHash).not.toBe(
                registerInput.password,
            );
        });

        it("should generate a valid UTC creation timestamp", async () => {
            const before = Date.now();

            await authService.register(registerInput);

            const after = Date.now();

            const input = repository.create.mock.calls[0]![0];

            const timestamp = new Date(input.createdAt);

            expect(timestamp.toISOString()).toBe(
                input.createdAt,
            );

            expect(timestamp.getTime())
                .toBeGreaterThanOrEqual(before);

            expect(timestamp.getTime())
                .toBeLessThanOrEqual(after);
        });

        it("should never expose password hashes during registration", async () => {
            const result = await authService.register(
                registerInput,
            );

            expect(result).not.toHaveProperty("passwordHash");

            expect(result).not.toHaveProperty("password");

            expect(JSON.stringify(result))
                .not.toContain(storedUser.passwordHash);
        });

        it("should prevent privilege escalation during registration", async () => {
            const maliciousInput = {
                ...registerInput,
                role: "admin",
            };

            const result = await authService.register(
                maliciousInput,
            );

            expect(result.role).toBe("customer");

            expect(repository.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    role: "customer",
                }),
            );
        });

        it("should reject duplicate email registration", async () => {
            repository.findByEmail.mockReturnValue(
                storedUser,
            );

            await expect(
                authService.register(registerInput),
            ).rejects.toBeInstanceOf(DuplicateEmailError);

            expect(passwordHasher.hash)
                .not.toHaveBeenCalled();

            expect(repository.create)
                .not.toHaveBeenCalled();
        });

        it("should handle duplicate email conflicts during persistence", async () => {
            repository.create.mockImplementation(() => {
                throw new DuplicateEmailError();
            });

            await expect(
                authService.register(registerInput),
            ).rejects.toBeInstanceOf(DuplicateEmailError);
        });

        it("should not persist users when password hashing fails", async () => {
            const failure = new Error("Hashing failed");

            passwordHasher.hash.mockRejectedValue(failure);

            await expect(
                authService.register(registerInput),
            ).rejects.toBe(failure);

            expect(repository.create)
                .not.toHaveBeenCalled();
        });
    });

    describe("login", () => {
        beforeEach(() => {
            repository.findByEmail.mockReturnValue(
                storedUser,
            );
        });

        it("should successfully log in a customer", async () => {
            const result = await authService.login(
                loginInput,
            );

            expect(passwordHasher.compare)
                .toHaveBeenCalledWith(
                    loginInput.password,
                    storedUser.passwordHash,
                );

            expect(tokenService.sign)
                .toHaveBeenCalledWith({
                    userId: storedUser.id,
                    role: "customer",
                });

            expect(result).toEqual({
                user: publicUser,
                token: "signed-jwt-token",
            });
        });

        it("should successfully log in an administrator", async () => {
            repository.findByEmail.mockReturnValue({
                ...storedUser,
                role: "admin",
            });

            const result = await authService.login(
                loginInput,
            );

            expect(tokenService.sign)
                .toHaveBeenCalledWith({
                    userId: storedUser.id,
                    role: "admin",
                });

            expect(result.user.role).toBe("admin");
        });

        it("should normalize email during login", async () => {
            await authService.login({
                ...loginInput,
                email: "  ALICE@EXAMPLE.COM  ",
            });

            expect(repository.findByEmail)
                .toHaveBeenCalledWith("alice@example.com");
        });

        it("should reject nonexistent users", async () => {
            repository.findByEmail.mockReturnValue(null);

            await expect(
                authService.login(loginInput),
            ).rejects.toBeInstanceOf(AppError);

            expect(tokenService.sign)
                .not.toHaveBeenCalled();
        });

        it("should reject incorrect passwords", async () => {
            passwordHasher.compare.mockResolvedValue(false);

            await expect(
                authService.login(loginInput),
            ).rejects.toMatchObject({
                statusCode: 401,
                code: "UNAUTHORIZED",
                message: "Invalid email or password",
            });

            expect(tokenService.sign)
                .not.toHaveBeenCalled();
        });

        it("should return identical errors for invalid credentials", async () => {
            repository.findByEmail.mockReturnValue(null);

            await expect(
                authService.login(loginInput),
            ).rejects.toMatchObject({
                statusCode: 401,
                code: "UNAUTHORIZED",
                message: "Invalid email or password",
            });

            repository.findByEmail.mockReturnValue(
                storedUser,
            );

            passwordHasher.compare.mockResolvedValue(false);

            await expect(
                authService.login(loginInput),
            ).rejects.toMatchObject({
                statusCode: 401,
                code: "UNAUTHORIZED",
                message: "Invalid email or password",
            });

            expect(tokenService.sign)
                .not.toHaveBeenCalled();
        });

        it("should never expose password hashes during login", async () => {
            const result = await authService.login(
                loginInput,
            );

            expect(result.user)
                .not.toHaveProperty("passwordHash");

            expect(result.user)
                .not.toHaveProperty("password");

            expect(JSON.stringify(result))
                .not.toContain(storedUser.passwordHash);
        });

        it("should preserve password whitespace exactly", async () => {
            const password = "  SecurePassword123!  ";

            repository.findByEmail.mockReturnValue(null);

            await authService.register({
                ...registerInput,
                password,
            });

            expect(passwordHasher.hash)
                .toHaveBeenCalledWith(password);

            repository.findByEmail.mockReturnValue(
                storedUser,
            );

            await authService.login({
                ...loginInput,
                password,
            });

            expect(passwordHasher.compare)
                .toHaveBeenCalledWith(
                    password,
                    storedUser.passwordHash,
                );
        });
    });
});

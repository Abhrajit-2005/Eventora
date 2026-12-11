
import type { UserRepository } from "../interfaces/user.repository.js";

import type { PasswordHasher } from "../interfaces/password-hasher.js";

import type { TokenService } from "../interfaces/token-service.js";

import type {
    User,
    PublicUser,
} from "../models/user.model.js";

import type {
    RegisterInput,
    LoginInput,
    AuthResult,
} from "../models/auth.model.js";

import { AppError } from "../errors/app.error.js";

import { DuplicateEmailError } from "../errors/duplicate-email.error.js";

export class AuthService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly passwordHasher: PasswordHasher,
        private readonly tokenService: TokenService,
    ) { }

    async register(input: RegisterInput): Promise<PublicUser> {
        const name = input.name.trim();
        const email = this.normalizeEmail(input.email);

        const existingUser =
            this.userRepository.findByEmail(email);

        if (existingUser) {
            throw new DuplicateEmailError();
        }

        const passwordHash =
            await this.passwordHasher.hash(input.password);

        const user = this.userRepository.create({
            name,
            email,
            passwordHash,
            role: "customer",
            createdAt: new Date().toISOString(),
        });

        return this.toPublicUser(user);
    }

    async login(input: LoginInput): Promise<AuthResult> {
        const email = this.normalizeEmail(input.email);

        const user = this.userRepository.findByEmail(email);

        if (!user) {
            throw this.invalidCredentials();
        }

        const isPasswordValid =
            await this.passwordHasher.compare(
                input.password,
                user.passwordHash,
            );

        if (!isPasswordValid) {
            throw this.invalidCredentials();
        }

        const token = this.tokenService.sign({
            userId: user.id,
            role: user.role,
        });

        return {
            user: this.toPublicUser(user),
            token,
        };
    }

    private normalizeEmail(email: string): string {
        return email.trim().toLowerCase();
    }

    private toPublicUser(user: User): PublicUser {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            createdAt: user.createdAt,
        };
    }

    private invalidCredentials(): AppError {
        return new AppError(
            401,
            "UNAUTHORIZED",
            "Invalid email or password",
        );
    }
}

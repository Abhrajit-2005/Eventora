
import jwt from "jsonwebtoken";

import type {
    AuthIdentity,
    TokenService,
} from "../interfaces/token-service.js";

import type { UserRole } from "../models/user.model.js";

const MIN_SECRET_BYTES = 32;
const DEFAULT_EXPIRATION_SECONDS = 3600;
const SIGNING_ALGORITHM = "HS256";

export class JwtTokenService implements TokenService {
    constructor(
        private readonly secret: string,
        private readonly expirationSeconds: number =
            DEFAULT_EXPIRATION_SECONDS,
    ) {
        if (
            Buffer.byteLength(secret.trim(), "utf8") <
            MIN_SECRET_BYTES
        ) {
            throw new RangeError(
                "JWT secret must contain at least 32 bytes",
            );
        }

        if (
            !Number.isSafeInteger(expirationSeconds) ||
            expirationSeconds <= 0
        ) {
            throw new RangeError(
                "JWT expiration must be a positive integer",
            );
        }
    }

    sign(identity: AuthIdentity): string {
        if (
            !Number.isSafeInteger(identity.userId) ||
            identity.userId <= 0 ||
            !this.isValidRole(identity.role)
        ) {
            throw new TypeError(
                "Invalid authentication identity",
            );
        }

        return jwt.sign(
            {
                role: identity.role,
            },
            this.secret,
            {
                algorithm: SIGNING_ALGORITHM,
                subject: String(identity.userId),
                expiresIn: this.expirationSeconds,
            },
        );
    }

    verify(token: string): AuthIdentity | null {
        try {
            const payload = jwt.verify(
                token,
                this.secret,
                {
                    algorithms: [SIGNING_ALGORITHM],
                },
            );

            if (typeof payload === "string") {
                return null;
            }

            if (
                typeof payload.exp !== "number" ||
                !Number.isSafeInteger(payload.exp)
            ) {
                return null;
            }

            if (
                typeof payload.sub !== "string" ||
                !/^[1-9]\d*$/.test(payload.sub)
            ) {
                return null;
            }

            const userId = Number(payload.sub);

            if (
                !Number.isSafeInteger(userId) ||
                userId <= 0
            ) {
                return null;
            }

            if (!this.isValidRole(payload.role)) {
                return null;
            }

            return {
                userId,
                role: payload.role,
            };
        } catch {
            return null;
        }
    }

    private isValidRole(role: unknown): role is UserRole {
        return role === "customer" || role === "admin";
    }
}

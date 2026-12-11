
export interface AuthConfig {
    jwtSecret: string;
    jwtExpirationSeconds: number;
    bcryptSaltRounds: number;
}

function parseExpiration(value: string): number {
    const match = /^(\d+)([smhd]?)$/.exec(
        value.trim(),
    );

    if (!match) {
        throw new Error(
            "JWT_EXPIRES_IN must be a valid duration",
        );
    }

    const amount = Number(match[1]);
    const unit = match[2] || "s";

    const multipliers: Record<string, number> = {
        s: 1,
        m: 60,
        h: 3600,
        d: 86400,
    };

    const seconds = amount * multipliers[unit]!;

    if (
        !Number.isSafeInteger(seconds) ||
        seconds <= 0
    ) {
        throw new Error(
            "JWT_EXPIRES_IN must be a positive duration",
        );
    }

    return seconds;
}

export function loadBcryptSaltRounds(
    env: NodeJS.ProcessEnv = process.env,
): number {
    const saltRounds = Number(
        env.BCRYPT_SALT_ROUNDS ?? "12",
    );

    if (
        !Number.isInteger(saltRounds) ||
        saltRounds < 4 ||
        saltRounds > 14
    ) {
        throw new Error(
            "BCRYPT_SALT_ROUNDS must be an integer between 4 and 14",
        );
    }

    if (
        env.NODE_ENV === "production" &&
        saltRounds < 10
    ) {
        throw new Error(
            "Production bcrypt salt rounds must be at least 10",
        );
    }

    return saltRounds;
}

export function loadAuthConfig(
    env: NodeJS.ProcessEnv = process.env,
): AuthConfig {
    const jwtSecret = env.JWT_SECRET;

    if (
        !jwtSecret ||
        Buffer.byteLength(jwtSecret.trim(), "utf8") < 32 ||
        jwtSecret === "replace-with-a-secure-random-secret"
    ) {
        throw new Error(
            "JWT_SECRET must be a secure secret of at least 32 bytes",
        );
    }

    const jwtExpirationSeconds = parseExpiration(
        env.JWT_EXPIRES_IN ?? "1h",
    );

    return {
        jwtSecret,
        jwtExpirationSeconds,
        bcryptSaltRounds: loadBcryptSaltRounds(env),
    };
}

import type { UserRole } from "../models/user.model.js";

export interface AuthIdentity {
    userId: number;
    role: UserRole;
}

export interface TokenService {
    sign(identity: AuthIdentity): string;

    verify(token: string): AuthIdentity | null;
}
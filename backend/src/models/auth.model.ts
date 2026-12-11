import type { PublicUser } from "./user.model.js";

export interface RegisterInput {
    name: string;
    email: string;
    password: string;
}

export interface LoginInput {
    email: string;
    password: string;
}

export interface AuthResult {
    user: PublicUser;
    token: string;
}
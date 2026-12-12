import { publicClient } from '../../../api/client';

import type { User } from '../../../types/user';

export interface LoginInput {
    email: string;
    password: string;
}

export interface RegisterInput extends LoginInput {
    name: string;
}

export interface LoginResponse {
    user: User;
    token: string;
}

export interface RegisterResponse {
    user: User;
}

export const authApi = {
    async login(input: LoginInput): Promise<LoginResponse> {
        const response =
            await publicClient.post<LoginResponse>(
                '/auth/login',
                input,
            );

        return response.data;
    },

    async register(
        input: RegisterInput,
    ): Promise<RegisterResponse> {
        const response =
            await publicClient.post<RegisterResponse>(
                '/auth/register',
                input,
            );

        return response.data;
    },
};
import {
    useSyncExternalStore,
    type ReactNode,
} from 'react';

import { AuthContext } from './auth-context';

import { authApi } from '../api/auth.api';

import type {
    LoginInput,
    RegisterInput,
} from '../api/auth.api';

import { sessionStore } from '../storage/session';

interface AuthProviderProps {
    children: ReactNode;
}

export function AuthProvider({
    children,
}: AuthProviderProps) {
    const session = useSyncExternalStore(
        sessionStore.subscribe,
        sessionStore.getSession,
    );

    async function login(
        input: LoginInput,
    ): Promise<void> {
        const response = await authApi.login(input);

        sessionStore.setSession({
            user: response.user,
            token: response.token,
        });
    }

    async function register(
        input: RegisterInput,
    ): Promise<void> {
        await authApi.register(input);
    }

    function logout(): void {
        sessionStore.clearSession();
    }

    const user = session?.user ?? null;

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: session !== null,
                isAdmin: user?.role === 'admin',
                login,
                register,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}
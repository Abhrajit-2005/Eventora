import {
    useEffect,
    useSyncExternalStore,
    type ReactNode,
} from 'react';

import { getTokenExpiry } from '../storage/token-expiry';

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

    useEffect(() => {
        if (!session) {
            return;
        }

        let timer: number | undefined;

        function checkExpiry() {
            window.clearTimeout(timer);

            // Do not invalidate a newer login session.
            if (sessionStore.getSession() !== session) {
                return;
            }

            const expiry = getTokenExpiry(session!.token);

            if (expiry === null || expiry <= Date.now()) {
                sessionStore.clearSession();
                return;
            }

            const remaining = expiry - Date.now();

            timer = window.setTimeout(
                checkExpiry,
                Math.min(remaining, 2_147_483_647),
            );
        }

        checkExpiry();

        window.addEventListener('focus', checkExpiry);

        return () => {
            window.clearTimeout(timer);

            window.removeEventListener(
                'focus',
                checkExpiry,
            );
        };
    }, [session]);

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
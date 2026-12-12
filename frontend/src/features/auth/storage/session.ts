import type { User } from '../../../types/user';
import { isTokenExpired } from './token-expiry';

export interface AuthSession {
    token: string;
    user: User;
}

const SESSION_KEY = 'eventora.auth.session';

type Listener = () => void;

const listeners = new Set<Listener>();

function isValidSession(
    value: unknown,
): value is AuthSession {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const session = value as Partial<AuthSession>;

    const user = session.user;

    return (
        typeof session.token === 'string' &&
        session.token.length > 0 &&
        !!user &&
        Number.isSafeInteger(user.id) &&
        user.id > 0 &&
        typeof user.name === 'string' &&
        typeof user.email === 'string' &&
        (
            user.role === 'customer' ||
            user.role === 'admin'
        )
    );
}

function readStoredSession(): AuthSession | null {
    try {
        const stored = sessionStorage.getItem(SESSION_KEY);

        if (!stored) {
            return null;
        }

        const parsed: unknown = JSON.parse(stored);

        if (!isValidSession(parsed) || isTokenExpired(parsed.token)) {
            sessionStorage.removeItem(SESSION_KEY);
            return null;
        }

        return parsed;
    } catch {
        return null;
    }
}

let currentSession = readStoredSession();

function notifyListeners(): void {
    listeners.forEach((listener) => listener());
}

export const sessionStore = {
    getSession(): AuthSession | null {
        return currentSession;
    },

    getToken(): string | null {
        return currentSession?.token ?? null;
    },

    setSession(session: AuthSession): void {
        if (!isValidSession(session) || isTokenExpired(session.token)) {
            throw new Error('Invalid authentication session');
        }

        sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify(session),
        );

        currentSession = session;

        notifyListeners();
    },

    clearSession(): void {
        currentSession = null;

        try {
            sessionStorage.removeItem(SESSION_KEY);
        } finally {
            notifyListeners();
        }
    },

    subscribe(listener: Listener): () => void {
        listeners.add(listener);

        return () => {
            listeners.delete(listener);
        };
    },
};
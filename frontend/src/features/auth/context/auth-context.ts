import { createContext } from 'react';

import type { User } from '../../../types/user';

import type {
    LoginInput,
    RegisterInput,
} from '../api/auth.api';

export interface AuthContextValue {
    user: User | null;
    isAuthenticated: boolean;
    isAdmin: boolean;

    login: (input: LoginInput) => Promise<void>;

    register: (input: RegisterInput) => Promise<void>;

    logout: () => void;
}

export const AuthContext =
    createContext<AuthContextValue | undefined>(
        undefined,
    );
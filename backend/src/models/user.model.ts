export type UserRole = 'customer' | 'admin';

export interface User {
    id: number;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    createdAt: string;
}

export type CreateUserInput = Omit<User, 'id'>;

export type PublicUser = Omit<User, 'passwordHash'>;
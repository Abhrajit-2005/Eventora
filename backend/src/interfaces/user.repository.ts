import type {
    User,
    CreateUserInput,
} from '../models/user.model.js';

export interface UserRepository {
    create(input: CreateUserInput): User;

    findById(id: number): User | null;

    findByEmail(email: string): User | null;
}
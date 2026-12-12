import { z } from 'zod';

export type AuthMode = 'login' | 'register';

const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Email address is too long')
    .email('Enter a valid email address');

const passwordSchema = z
    .string()
    .min(1, 'Password is required')
    .refine(
        (value) =>
            new TextEncoder().encode(value).length <= 72,
        'Password must not exceed 72 bytes',
    );

const registrationPasswordSchema = passwordSchema
    .refine(
        (value) => value.length >= 8,
        'Password must contain at least 8 characters',
    )
    .refine(
        (value) => /[a-zA-Z]/.test(value),
        'Password must contain at least one letter',
    )
    .refine(
        (value) => /\d/.test(value),
        'Password must contain at least one number',
    );

export function createAuthSchema(mode: AuthMode) {
    return z.object({
        name:
            mode === 'register'
                ? z
                    .string()
                    .trim()
                    .min(2, 'Name must contain at least 2 characters')
                    .max(100, 'Name must not exceed 100 characters')
                : z.string(),

        email: emailSchema,

        password:
            mode === 'register'
                ? registrationPasswordSchema
                : passwordSchema,
    });
}

export type AuthFormValues = z.infer<
    ReturnType<typeof createAuthSchema>
>;
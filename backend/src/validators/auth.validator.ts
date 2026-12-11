
import { z } from "zod";

const MAX_PASSWORD_BYTES = 72;

const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required")
    .max(254, "Email must not exceed 254 characters")
    .email("Invalid email address");

function isWithinPasswordByteLimit(password: string): boolean {
    return Buffer.byteLength(password, "utf8") <=
        MAX_PASSWORD_BYTES;
}

const registrationPasswordSchema = z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .regex(/[a-zA-Z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one digit")
    .refine(isWithinPasswordByteLimit, {
        message: "Password must not exceed 72 bytes",
    });

const loginPasswordSchema = z
    .string()
    .min(1, "Password is required")
    .refine(isWithinPasswordByteLimit, {
        message: "Password must not exceed 72 bytes",
    });

export const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must contain at least 2 characters")
        .max(100, "Name must not exceed 100 characters"),

    email: emailSchema,

    password: registrationPasswordSchema,
}).strict();

export const loginSchema = z.object({
    email: emailSchema,

    password: loginPasswordSchema,
}).strict();

import { useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import {
    Mail,
    LockKeyhole,
    UserRound,
    Eye,
    EyeOff,
    LoaderCircle,
    ArrowRight,
    CircleAlert,
} from 'lucide-react';

import { getApiErrorMessage } from '../../../api/api-error';

import {
    createAuthSchema,
    type AuthMode,
    type AuthFormValues,
} from '../schemas/auth.schema';

interface AuthFormProps {
    mode: AuthMode;

    onSubmit: (
        values: AuthFormValues,
    ) => Promise<void>;
}

const inputClassName =
    'w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-11 pr-4 text-sm text-heading outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 disabled:bg-slate-50';

export function AuthForm({
    mode,
    onSubmit,
}: AuthFormProps) {
    const isRegister = mode === 'register';

    const [showPassword, setShowPassword] =
        useState(false);

    const [serverError, setServerError] =
        useState('');

    const {
        register,
        handleSubmit,
        formState: {
            errors,
            isSubmitting,
        },
    } = useForm<AuthFormValues>({
        resolver: zodResolver(
            createAuthSchema(mode),
        ),

        defaultValues: {
            name: '',
            email: '',
            password: '',
        },

        mode: 'onTouched',
    });

    async function submit(
        values: AuthFormValues,
    ): Promise<void> {
        setServerError('');

        try {
            await onSubmit(values);
        } catch (error) {
            setServerError(
                getApiErrorMessage(error),
            );
        }
    }

    return (
        <form
            onSubmit={handleSubmit(submit)}
            className="mt-8 space-y-5"
            noValidate
            aria-busy={isSubmitting}
        >

            {serverError && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <CircleAlert
                        size={18}
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                    />

                    <span>{serverError}</span>
                </div>
            )}

            {isRegister && (
                <div>

                    <label
                        htmlFor="name"
                        className="mb-2 block text-sm font-medium text-heading"
                    >
                        Full name
                    </label>

                    <div className="relative">

                        <UserRound
                            size={18}
                            aria-hidden="true"
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            id="name"
                            type="text"
                            placeholder="Enter your full name"
                            autoComplete="name"
                            className={inputClassName}
                            disabled={isSubmitting}
                            aria-invalid={!!errors.name}
                            aria-describedby={
                                errors.name
                                    ? 'name-error'
                                    : undefined
                            }
                            {...register('name')}
                        />

                    </div>

                    {errors.name && (
                        <p
                            id="name-error"
                            className="mt-1.5 text-sm text-red-600"
                        >
                            {errors.name.message}
                        </p>
                    )}

                </div>
            )}

            <div>

                <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-medium text-heading"
                >
                    Email address
                </label>

                <div className="relative">

                    <Mail
                        size={18}
                        aria-hidden="true"
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        className={inputClassName}
                        disabled={isSubmitting}
                        aria-invalid={!!errors.email}
                        aria-describedby={
                            errors.email
                                ? 'email-error'
                                : undefined
                        }
                        {...register('email')}
                    />

                </div>

                {errors.email && (
                    <p
                        id="email-error"
                        className="mt-1.5 text-sm text-red-600"
                    >
                        {errors.email.message}
                    </p>
                )}

            </div>

            <div>

                <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-medium text-heading"
                >
                    Password
                </label>

                <div className="relative">

                    <LockKeyhole
                        size={18}
                        aria-hidden="true"
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        autoComplete={
                            isRegister
                                ? 'new-password'
                                : 'current-password'
                        }
                        className={`${inputClassName} pr-12`}
                        disabled={isSubmitting}
                        aria-invalid={!!errors.password}
                        aria-describedby={
                            errors.password
                                ? 'password-error'
                                : isRegister
                                    ? 'password-hint'
                                    : undefined
                        }
                        {...register('password')}
                    />

                    <button
                        type="button"
                        onClick={() =>
                            setShowPassword((value) => !value)
                        }
                        aria-label={
                            showPassword
                                ? 'Hide password'
                                : 'Show password'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:text-heading"
                    >
                        {showPassword
                            ? <EyeOff size={18} aria-hidden="true" />
                            : <Eye size={18} aria-hidden="true" />
                        }
                    </button>

                </div>

                {errors.password ? (
                    <p
                        id="password-error"
                        className="mt-1.5 text-sm text-red-600"
                    >
                        {errors.password.message}
                    </p>
                ) : isRegister && (
                    <p
                        id="password-hint"
                        className="mt-2 text-xs leading-relaxed text-muted"
                    >
                        At least 8 characters, including one letter
                        and one number.
                    </p>
                )}

            </div>

            <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3.5 font-semibold text-white transition hover:bg-primary-700 disabled:opacity-60"
            >

                {isSubmitting ? (
                    <>
                        <LoaderCircle
                            size={19}
                            className="animate-spin"
                            aria-hidden="true"
                        />

                        {isRegister
                            ? 'Creating account...'
                            : 'Signing in...'}
                    </>
                ) : (
                    <>
                        {isRegister
                            ? 'Create account'
                            : 'Sign in'}

                        <ArrowRight
                            size={19}
                            aria-hidden="true"
                        />
                    </>
                )}

            </button>

        </form>
    );
}
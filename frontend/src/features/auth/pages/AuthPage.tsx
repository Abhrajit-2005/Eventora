import {
    Link,
    Navigate,
    useLocation,
    useNavigate,
} from 'react-router-dom';

import { CircleCheck } from 'lucide-react';

import { AuthLayout } from '../../../features/auth/components/AuthLayout';

import { AuthForm } from '../../../features/auth/components/AuthForm';

import { useAuth } from '../../../features/auth/hooks/useAuth';

import type {
    AuthMode,
    AuthFormValues,
} from '../../../features/auth/schemas/auth.schema';

interface AuthPageProps {
    mode: AuthMode;
}

export function AuthPage({
    mode,
}: AuthPageProps) {
    const navigate = useNavigate();

    const location = useLocation();

    const {
        login,
        register,
        isAuthenticated,
    } = useAuth();

    const isRegister = mode === 'register';

    const registered =
        !isRegister &&
        location.state?.registered === true;

    if (isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    async function handleSubmit(
        values: AuthFormValues,
    ): Promise<void> {
        if (isRegister) {
            await register({
                name: values.name,
                email: values.email,
                password: values.password,
            });

            navigate('/login', {
                replace: true,
                state: {
                    registered: true,
                },
            });

            return;
        }

        await login({
            email: values.email,
            password: values.password,
        });

        navigate('/', {
            replace: true,
        });
    }

    return (
        <AuthLayout>

            <div>

                <p className="mb-3 text-sm font-semibold text-primary-600">
                    {isRegister
                        ? 'GET STARTED'
                        : 'WELCOME BACK'}
                </p>

                <h1 className="text-3xl font-bold tracking-tight text-heading sm:text-4xl">
                    {isRegister
                        ? 'Create your account'
                        : 'Sign in to Eventora'}
                </h1>

                <p className="mt-3 leading-relaxed text-muted">
                    {isRegister
                        ? 'Join Eventora and discover your next unforgettable experience.'
                        : 'Enter your credentials to explore events and manage your bookings.'}
                </p>

            </div>

            {registered && (
                <div
                    role="status"
                    className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
                >
                    <CircleCheck
                        size={20}
                        className="shrink-0"
                        aria-hidden="true"
                    />

                    <p>
                        Account created successfully!
                        You can now sign in.
                    </p>
                </div>
            )}

            <AuthForm
                key={mode}
                mode={mode}
                onSubmit={handleSubmit}
            />

            <p className="mt-8 text-center text-sm text-muted">

                {isRegister
                    ? 'Already have an account? '
                    : "Don't have an account? "}

                <Link
                    to={isRegister ? '/login' : '/register'}
                    className="font-semibold text-primary-600 hover:text-primary-700 hover:underline"
                >
                    {isRegister
                        ? 'Sign in'
                        : 'Create account'}
                </Link>

            </p>

            <div className="mt-10 border-t border-slate-200 pt-6 text-center text-xs text-slate-500">
                Secure authentication powered by Eventora.
            </div>

        </AuthLayout>
    );
}
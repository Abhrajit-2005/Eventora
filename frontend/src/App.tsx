import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import {
  Ticket,
  LogOut,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

import { AuthProvider } from './features/auth/context/AuthProvider';

import { AuthPage } from './features/auth/pages/AuthPage';

import { useAuth } from './features/auth/hooks/useAuth';

function DashboardPreview() {
  const {
    user,
    isAuthenticated,
    isAdmin,
    logout,
  } = useAuth();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <main className="min-h-screen bg-surface">

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary-600 p-2.5 text-white">
              <Ticket size={24} aria-hidden="true" />
            </div>

            <span className="text-xl font-bold text-heading">
              eventora.
            </span>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut size={17} aria-hidden="true" />

            Logout
          </button>

        </div>

      </header>

      <section className="mx-auto max-w-7xl px-6 py-12">

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">

          <div className="mb-6 inline-flex rounded-2xl bg-primary-50 p-4 text-primary-600">
            {isAdmin
              ? <ShieldCheck size={32} aria-hidden="true" />
              : <UserRound size={32} aria-hidden="true" />
            }
          </div>

          <h1 className="text-3xl font-bold text-heading">
            Welcome, {user.name}!
          </h1>

          <p className="mt-3 text-muted">
            You have successfully signed in to Eventora.
          </p>

          <div className="mt-8 space-y-4 border-t border-slate-200 pt-6">

            <div>
              <p className="text-sm text-muted">
                Email address
              </p>

              <p className="mt-1 break-all font-medium">
                {user.email}
              </p>
            </div>

            <div>
              <p className="text-sm text-muted">
                Account role
              </p>

              <span className="mt-2 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium capitalize text-indigo-700">
                {user.role}
              </span>
            </div>

          </div>

        </div>

      </section>

    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>

      <BrowserRouter>

        <Routes>

          <Route
            path="/login"
            element={
              <AuthPage
                key="login"
                mode="login"
              />
            }
          />

          <Route
            path="/register"
            element={
              <AuthPage
                key="register"
                mode="register"
              />
            }
          />

          <Route
            path="/"
            element={<DashboardPreview />}
          />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>

      </BrowserRouter>

    </AuthProvider>
  );
}
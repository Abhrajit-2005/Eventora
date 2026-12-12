import { Ticket } from 'lucide-react';

export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-6">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">

        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-600 text-white">
          <Ticket size={32} aria-hidden="true" />
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-heading">
          Eventora
        </h1>

        <p className="mt-3 text-lg text-muted">
          Discover. Book. Experience.
        </p>

        <div className="my-6 h-px bg-slate-200" />

        <p className="text-sm text-slate-600">
          Event Ticket Booking System
        </p>

        <p className="mt-2 text-sm font-medium text-emerald-700">
          Frontend setup initialized
        </p>

      </section>
    </main>
  );
}
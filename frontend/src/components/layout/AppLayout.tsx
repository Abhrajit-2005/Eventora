import { Outlet } from 'react-router-dom';

import { Navbar } from './Navbar';

export function AppLayout() {
    return (
        <div className="flex min-h-screen flex-col bg-surface">

            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3"
            >
                Skip to main content
            </a>

            <Navbar />

            <main
                id="main-content"
                tabIndex={-1}
                className="flex-1"
            >
                <Outlet />
            </main>

            <footer className="border-t border-slate-200 bg-white">

                <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-center text-xs text-muted sm:flex-row sm:justify-between sm:text-left">

                    <p>
                        © {new Date().getFullYear()} Eventora.
                        All rights reserved.
                    </p>

                    <p>
                        Discover. Book. Experience.
                    </p>

                </div>

            </footer>

        </div>
    );
}
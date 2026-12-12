import { useState } from 'react';

import {
    Link,
    NavLink,
} from 'react-router-dom';

import {
    Ticket,
    Compass,
    TicketCheck,
    ShieldCheck,
    LogOut,
    Menu,
    X,
} from 'lucide-react';

import { useAuth } from '../../features/auth/hooks/useAuth';

const baseLinkClass =
    'flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition';

function getNavClass({
    isActive,
}: {
    isActive: boolean;
}) {
    return `${baseLinkClass} ${isActive
            ? 'bg-primary-50 text-primary-700'
            : 'text-slate-600 hover:bg-slate-100 hover:text-heading'
        }`;
}

export function Navbar() {
    const {
        user,
        isAdmin,
        logout,
    } = useAuth();

    const [menuOpen, setMenuOpen] = useState(false);

    const initial = user?.name
        .trim()
        .charAt(0)
        .toUpperCase() || 'U';

    function closeMenu() {
        setMenuOpen(false);
    }

    function handleLogout() {
        closeMenu();
        logout();
    }

    return (
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">

            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between px-4 py-3 sm:px-6 lg:px-8">

                <Link
                    to="/"
                    onClick={closeMenu}
                    className="flex items-center gap-3"
                >
                    <div className="rounded-xl bg-primary-600 p-2.5 text-white">
                        <Ticket size={24} aria-hidden="true" />
                    </div>

                    <span className="text-xl font-bold tracking-tight text-heading">
                        eventora.
                    </span>
                </Link>

                <button
                    type="button"
                    onClick={() =>
                        setMenuOpen((open) => !open)
                    }
                    aria-label={
                        menuOpen
                            ? 'Close navigation'
                            : 'Open navigation'
                    }
                    aria-expanded={menuOpen}
                    aria-controls="main-navigation"
                    className="rounded-lg border border-slate-200 p-2.5 text-slate-600 md:hidden"
                >
                    {menuOpen
                        ? <X size={22} aria-hidden="true" />
                        : <Menu size={22} aria-hidden="true" />}
                </button>

                <nav
                    id="main-navigation"
                    aria-label="Main navigation"
                    className={`${menuOpen ? 'flex' : 'hidden'
                        } mt-4 w-full flex-col gap-2 border-t border-slate-200 pt-4 md:mt-0 md:flex md:w-auto md:flex-row md:items-center md:border-0 md:pt-0`}
                >

                    <NavLink
                        to="/"
                        end
                        onClick={closeMenu}
                        className={getNavClass}
                    >
                        <Compass size={18} aria-hidden="true" />
                        Explore
                    </NavLink>

                    <NavLink
                        to="/bookings"
                        onClick={closeMenu}
                        className={getNavClass}
                    >
                        <TicketCheck size={18} aria-hidden="true" />
                        My Bookings
                    </NavLink>

                    {isAdmin && (
                        <NavLink
                            to="/admin"
                            onClick={closeMenu}
                            className={getNavClass}
                        >
                            <ShieldCheck size={18} aria-hidden="true" />
                            Admin Portal
                        </NavLink>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-4 border-t border-slate-200 px-2 pt-4 md:ml-2 md:mt-0 md:border-0 md:border-l md:pl-5 md:pr-0 md:pt-0">

                        <div className="flex min-w-0 items-center gap-3">

                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
                                {initial}
                            </div>

                            <div className="min-w-0 md:hidden lg:block">

                                <p className="max-w-32 truncate text-sm font-semibold text-heading">
                                    {user?.name}
                                </p>

                                <p className="text-xs capitalize text-muted">
                                    {user?.role}
                                </p>

                            </div>

                        </div>

                        <button
                            type="button"
                            onClick={handleLogout}
                            aria-label="Log out"
                            title="Log out"
                            className="flex items-center gap-2 rounded-lg p-2.5 text-sm text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                        >
                            <LogOut size={19} aria-hidden="true" />

                            <span className="md:hidden">
                                Logout
                            </span>
                        </button>

                    </div>

                </nav>

            </div>

        </header>
    );
}
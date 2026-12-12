import {
    Link,
    NavLink,
    Outlet,
} from 'react-router-dom';

import {
    ShieldCheck,
    LayoutDashboard,
    CalendarDays,
    ArrowLeft,
} from 'lucide-react';

function getSidebarClass({
    isActive,
}: {
    isActive: boolean;
}) {
    return `flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-3 text-sm font-medium transition ${isActive
            ? 'bg-primary-50 text-primary-700'
            : 'text-slate-600 hover:bg-slate-100'
        }`;
}

export function AdminLayout() {
    return (
        <div className="mx-auto flex min-h-[75vh] max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8 lg:py-8">

            <aside className="h-fit shrink-0 rounded-2xl border border-slate-200 bg-white p-4 lg:sticky lg:top-24 lg:w-64">

                <div className="mb-6 flex items-center gap-3 px-2">

                    <div className="rounded-xl bg-primary-50 p-3 text-primary-600">
                        <ShieldCheck
                            size={24}
                            aria-hidden="true"
                        />
                    </div>

                    <div>
                        <h2 className="font-bold text-heading">
                            Administration
                        </h2>

                        <p className="text-xs text-muted">
                            Management portal
                        </p>
                    </div>

                </div>

                <p className="mb-3 px-4 text-xs font-semibold tracking-wider text-slate-400">
                    WORKSPACE
                </p>

                <nav
                    aria-label="Administrator navigation"
                    className="flex flex-wrap gap-2 lg:flex-col"
                >

                    <NavLink
                        to="/admin"
                        end
                        className={getSidebarClass}
                    >
                        <LayoutDashboard
                            size={19}
                            aria-hidden="true"
                        />

                        Overview
                    </NavLink>

                    <NavLink
                        to="/admin/events"
                        className={getSidebarClass}
                    >
                        <CalendarDays
                            size={19}
                            aria-hidden="true"
                        />

                        Manage Events
                    </NavLink>

                </nav>

                <div className="mt-6 border-t border-slate-200 pt-4">

                    <Link
                        to="/"
                        className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-heading"
                    >
                        <ArrowLeft
                            size={18}
                            aria-hidden="true"
                        />

                        Back to Explore
                    </Link>

                </div>

            </aside>

            <div className="min-w-0 flex-1">
                <Outlet />
            </div>

        </div>
    );
}
import {
    Search,
    SlidersHorizontal,
    RotateCcw,
    CircleAlert,
} from 'lucide-react';

import type { EventFilterValues } from '../utils/events-filter';

interface EventFiltersProps {
    values: EventFilterValues;
    error: string | null;
    activeCount: number;
    onChange: (values: EventFilterValues) => void;
    onApply: () => void;
    onClear: () => void;
}

const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-heading outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100';

const labelClass =
    'mb-2 block text-sm font-medium text-heading';

export function EventFilters({
    values,
    error,
    activeCount,
    onChange,
    onApply,
    onClear,
}: EventFiltersProps) {
    function update(
        field: keyof EventFilterValues,
        value: string,
    ) {
        onChange({
            ...values,
            [field]: value,
        });
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                onApply();
            }}
            className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-primary-50 p-3 text-primary-600">
                        <SlidersHorizontal
                            size={22}
                            aria-hidden="true"
                        />
                    </div>

                    <div>
                        <h3 className="text-lg font-bold text-heading">
                            Find your next event
                        </h3>

                        <p className="text-sm text-muted">
                            Discover events that match your interests.
                        </p>
                    </div>

                </div>

                {activeCount > 0 && (
                    <span className="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-medium text-primary-700">
                        {activeCount} active filters
                    </span>
                )}

            </div>

            {/* Event name search */}

            <label
                htmlFor="event-search"
                className={labelClass}
            >
                Event name
            </label>

            <div className="flex flex-col gap-3 sm:flex-row">

                <div className="relative flex-1">

                    <Search
                        size={19}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                    />

                    <input
                        id="event-search"
                        type="search"
                        placeholder="Search concerts, sports, conferences..."
                        value={values.name}
                        onChange={(event) =>
                            update('name', event.target.value)
                        }
                        className={`${inputClass} pl-12`}
                    />

                </div>

                <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
                >
                    <Search size={18} aria-hidden="true" />
                    Search
                </button>

            </div>

            {/* Advanced filters */}

            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

                <div>

                    <label
                        htmlFor="event-category"
                        className={labelClass}
                    >
                        Category
                    </label>

                    <input
                        id="event-category"
                        list="event-categories"
                        placeholder="All categories"
                        value={values.category}
                        onChange={(event) =>
                            update(
                                'category',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                    <datalist id="event-categories">
                        <option value="Concert" />
                        <option value="Conference" />
                        <option value="Sports" />
                        <option value="Theatre" />
                        <option value="Exhibition" />
                        <option value="Comedy" />
                        <option value="Workshop" />
                        <option value="Festival" />
                    </datalist>

                </div>

                <div>

                    <label
                        htmlFor="event-venue"
                        className={labelClass}
                    >
                        Venue
                    </label>

                    <input
                        id="event-venue"
                        type="text"
                        placeholder="Enter venue or city"
                        value={values.venue}
                        onChange={(event) =>
                            update(
                                'venue',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                </div>

                <div>

                    <label
                        htmlFor="event-start-date"
                        className={labelClass}
                    >
                        From date (UTC)
                    </label>

                    <input
                        id="event-start-date"
                        type="date"
                        value={values.startDate}
                        onChange={(event) =>
                            update(
                                'startDate',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                </div>

                <div>

                    <label
                        htmlFor="event-end-date"
                        className={labelClass}
                    >
                        To date (UTC)
                    </label>

                    <input
                        id="event-end-date"
                        type="date"
                        value={values.endDate}
                        onChange={(event) =>
                            update(
                                'endDate',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                </div>

                <div>

                    <label
                        htmlFor="event-min-price"
                        className={labelClass}
                    >
                        Minimum price (₹)
                    </label>

                    <input
                        id="event-min-price"
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={values.minPrice}
                        onChange={(event) =>
                            update(
                                'minPrice',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                </div>

                <div>

                    <label
                        htmlFor="event-max-price"
                        className={labelClass}
                    >
                        Maximum price (₹)
                    </label>

                    <input
                        id="event-max-price"
                        type="text"
                        inputMode="decimal"
                        placeholder="Any price"
                        value={values.maxPrice}
                        onChange={(event) =>
                            update(
                                'maxPrice',
                                event.target.value,
                            )
                        }
                        className={inputClass}
                    />

                </div>

            </div>

            {error && (
                <div
                    role="alert"
                    className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <CircleAlert
                        size={18}
                        className="shrink-0"
                        aria-hidden="true"
                    />

                    <span>{error}</span>
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">

                <button
                    type="button"
                    onClick={onClear}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-heading"
                >
                    <RotateCcw
                        size={16}
                        aria-hidden="true"
                    />

                    Clear all filters
                </button>

                <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-primary-700"
                >
                    <SlidersHorizontal
                        size={17}
                        aria-hidden="true"
                    />

                    Apply filters
                </button>

            </div>

        </form>
    );
}
import {
    Pencil,
    PlusCircle,
    Trash2,
} from 'lucide-react';

import type { Event } from '../../../types/event';

interface AdminEventActionsProps {
    event: Event;
    onEdit: (event: Event) => void;
    onAddSeats: (event: Event) => void;
    onDelete: (event: Event) => void;
}

export function AdminEventActions({
    event,
    onEdit,
    onAddSeats,
    onDelete,
}: AdminEventActionsProps) {
    return (
        <div className="flex items-center gap-2">

            <button
                type="button"
                onClick={() => onEdit(event)}
                title="Edit event"
                aria-label={`Edit ${event.name}`}
                className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600 transition hover:bg-indigo-100"
            >
                <Pencil
                    size={18}
                    aria-hidden="true"
                />
            </button>

            <button
                type="button"
                onClick={() => onAddSeats(event)}
                title="Add seats"
                aria-label={`Add seats to ${event.name}`}
                className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600 transition hover:bg-emerald-100"
            >
                <PlusCircle
                    size={18}
                    aria-hidden="true"
                />
            </button>

            <button
                type="button"
                onClick={() => onDelete(event)}
                title="Delete event"
                aria-label={`Delete ${event.name}`}
                className="rounded-lg bg-red-50 p-2.5 text-red-600 transition hover:bg-red-100"
            >
                <Trash2
                    size={18}
                    aria-hidden="true"
                />
            </button>

        </div>
    );
}
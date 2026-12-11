import type { DatabaseSync } from 'node:sqlite';

import type {
    Event,
    CreateEventInput,
    UpdateEventInput,
    EventSearchFilters,
} from '../models/event.model.js';

import type {
    EventRepository
} from '../interfaces/event.repository.js';

interface EventRow {
    id: number;
    event_code: string;
    name: string;
    venue: string;
    category: string;
    event_date_time: string;
    ticket_price_paise: number;
    seats_available: number;
    created_at: string;
    deleted_at: string | null;
}

export class SqliteEventRepository implements EventRepository {
    constructor(private readonly database: DatabaseSync) { }

    create(input: CreateEventInput): Event {
        const row = this.database.prepare(`
            INSERT INTO events (
                event_code,
                name,
                venue,
                category,
                event_date_time,
                ticket_price_paise,
                seats_available,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING *
        `).get(
            input.eventCode,
            input.name,
            input.venue,
            input.category,
            input.eventDateTime,
            input.ticketPricePaise,
            input.seatsAvailable,
            input.createdAt
        ) as unknown as EventRow;

        return this.toDomain(row);
    }

    findById(id: number): Event | null {
        const row = this.database.prepare(`
            SELECT *
            FROM events
            WHERE id = ?
        `).get(id) as EventRow | undefined;

        return row ? this.toDomain(row) : null;
    }

    findByCode(eventCode: string): Event | null {
        const row = this.database.prepare(`
            SELECT *
            FROM events
            WHERE event_code = ?
        `).get(eventCode) as EventRow | undefined;

        return row ? this.toDomain(row) : null;
    }

    findUpcoming(now: string): Event[] {
        const rows = this.database.prepare(`
        SELECT *
        FROM events
        WHERE event_date_time >= ?
            AND deleted_at IS NULL
        ORDER BY event_date_time ASC, id ASC
    `).all(now) as unknown as EventRow[];

        return rows.map(row => this.toDomain(row));
    }

    search(
        _filters: EventSearchFilters,
        _now: string
    ): Event[] {
        throw new Error('Method not implemented');
    }

    update(
        _id: number,
        _input: UpdateEventInput
    ): Event | null {
        throw new Error('Method not implemented');
    }

    softDelete(
        _id: number,
        _deletedAt: string
    ): boolean {
        throw new Error('Method not implemented');
    }

    increaseAvailableSeats(
        _id: number,
        _seats: number
    ): boolean {
        throw new Error('Method not implemented');
    }

    decreaseAvailableSeats(
        _id: number,
        _seats: number
    ): boolean {
        throw new Error('Method not implemented');
    }

    private toDomain(row: EventRow): Event {
        return {
            id: row.id,
            eventCode: row.event_code,
            name: row.name,
            venue: row.venue,
            category: row.category,
            eventDateTime: row.event_date_time,
            ticketPricePaise: row.ticket_price_paise,
            seatsAvailable: row.seats_available,
            createdAt: row.created_at,
            deletedAt: row.deleted_at,
        };
    }
}
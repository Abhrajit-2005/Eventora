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

import { DuplicateEventCodeError } from
    '../errors/duplicate-event-code.error.js';

import type {
    HistoricalEventRepository,
} from '../interfaces/historical-event.repository.js';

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

export class SqliteEventRepository implements EventRepository, HistoricalEventRepository {
    constructor(private readonly database: DatabaseSync) { }

    create(input: CreateEventInput): Event {
        return this.executeWrite(() => {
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
        });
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
        filters: EventSearchFilters,
        now: string
    ): Event[] {
        const conditions: string[] = [
            'event_date_time >= ?',
            'deleted_at IS NULL'
        ];

        const params: (string | number)[] = [now];

        if (filters.name !== undefined) {
            conditions.push('INSTR(LOWER(name), LOWER(?)) > 0');
            params.push(filters.name);
        }

        if (filters.venue !== undefined) {
            conditions.push('INSTR(LOWER(venue), LOWER(?)) > 0');
            params.push(filters.venue);
        }

        if (filters.category !== undefined) {
            conditions.push('LOWER(category) = LOWER(?)');
            params.push(filters.category);
        }

        if (filters.startDate !== undefined) {
            conditions.push('event_date_time >= ?');
            params.push(filters.startDate);
        }

        if (filters.endDate !== undefined) {
            conditions.push('event_date_time <= ?');
            params.push(filters.endDate);
        }

        if (filters.minPricePaise !== undefined) {
            conditions.push('ticket_price_paise >= ?');
            params.push(filters.minPricePaise);
        }

        if (filters.maxPricePaise !== undefined) {
            conditions.push('ticket_price_paise <= ?');
            params.push(filters.maxPricePaise);
        }

        const query = `
        SELECT *
        FROM events
        WHERE ${conditions.join(' AND ')}
        ORDER BY event_date_time ASC, id ASC
    `;

        const rows = this.database.prepare(query)
            .all(...params) as unknown as EventRow[];

        return rows.map(row => this.toDomain(row));
    }

    update(
        id: number,
        input: UpdateEventInput
    ): Event | null {
        return this.executeWrite(() => {
            const fields: string[] = [];
            const params: (string | number)[] = [];

            if (input.eventCode !== undefined) {
                fields.push('event_code = ?');
                params.push(input.eventCode);
            }

            if (input.name !== undefined) {
                fields.push('name = ?');
                params.push(input.name);
            }

            if (input.venue !== undefined) {
                fields.push('venue = ?');
                params.push(input.venue);
            }

            if (input.category !== undefined) {
                fields.push('category = ?');
                params.push(input.category);
            }

            if (input.eventDateTime !== undefined) {
                fields.push('event_date_time = ?');
                params.push(input.eventDateTime);
            }

            if (input.ticketPricePaise !== undefined) {
                fields.push('ticket_price_paise = ?');
                params.push(input.ticketPricePaise);
            }

            if (fields.length === 0) {
                const event = this.findById(id);

                return event && event.deletedAt === null
                    ? event
                    : null;
            }

            params.push(id);

            const row = this.database.prepare(`
        UPDATE events
        SET ${fields.join(', ')}
        WHERE id = ?
            AND deleted_at IS NULL
        RETURNING *
    `).get(...params) as EventRow | undefined;

            return row ? this.toDomain(row) : null;
        });
    }

    softDelete(
        id: number,
        deletedAt: string
    ): boolean {
        const result = this.database.prepare(`
        UPDATE events
        SET deleted_at = ?
        WHERE id = ?
            AND deleted_at IS NULL
    `).run(deletedAt, id);

        return result.changes === 1;
    }

    increaseAvailableSeats(
        id: number,
        seats: number
    ): boolean {
        if (!Number.isSafeInteger(seats) || seats <= 0) {
            return false;
        }

        const result = this.database.prepare(`
        UPDATE events
        SET seats_available = seats_available + ?
        WHERE id = ?
            AND deleted_at IS NULL
            AND seats_available <= ?
    `).run(
            seats,
            id,
            Number.MAX_SAFE_INTEGER - seats
        );

        return result.changes === 1;
    }

    decreaseAvailableSeats(
        id: number,
        seats: number
    ): boolean {
        if (!Number.isSafeInteger(seats) || seats <= 0) {
            return false;
        }

        const result = this.database.prepare(`
        UPDATE events
        SET seats_available = seats_available - ?
        WHERE id = ?
            AND deleted_at IS NULL
            AND seats_available >= ?
    `).run(seats, id, seats);

        return result.changes === 1;
    }

    findByIdIncludingDeleted(id: number): Event | null {
        const row = this.database.prepare(`
        SELECT *
        FROM events
        WHERE id = ?
    `).get(id) as EventRow | undefined;

        return row ? this.toDomain(row) : null;
    }

    restoreSeatsForCancellation(
        id: number,
        seats: number
    ): boolean {
        if (!Number.isSafeInteger(seats) || seats <= 0) {
            return false;
        }

        const result = this.database.prepare(`
        UPDATE events
        SET seats_available = seats_available + ?
        WHERE id = ?
          AND seats_available <= ?
    `).run(
            seats,
            id,
            Number.MAX_SAFE_INTEGER - seats,
        );

        return Number(result.changes) === 1;
    }

    private isDuplicateEventCodeError(
        error: unknown
    ): boolean {
        if (typeof error !== 'object' || error === null) {
            return false;
        }

        return (
            'code' in error &&
            error.code === 'ERR_SQLITE_ERROR' &&

            'errcode' in error &&
            error.errcode === 2067 &&

            'message' in error &&
            error.message ===
            'UNIQUE constraint failed: events.event_code'
        );
    }

    private executeWrite<T>(
        operation: () => T
    ): T {
        try {
            return operation();
        } catch (error) {
            if (this.isDuplicateEventCodeError(error)) {
                throw new DuplicateEventCodeError();
            }

            throw error;
        }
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
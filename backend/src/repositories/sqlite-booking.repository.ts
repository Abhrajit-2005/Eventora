import type { DatabaseSync } from 'node:sqlite';

import type {
    Booking,
    BookingStatus,
    CreateBookingInput,
} from '../models/booking.model.js';

import type {
    BookingRepository,
} from '../interfaces/booking.repository.js';

import type {
    BookingDetails,
} from '../models/booking.model.js';

import type {
    BookingHistoryRepository,
} from '../interfaces/booking-history.repository.js';

interface BookingRow {
    id: number;
    user_id: number;
    event_id: number;
    tickets: number;
    total_price_paise: number;
    booked_at: string;
    status: BookingStatus;
}

export class SqliteBookingRepository
    implements BookingRepository, BookingHistoryRepository {

    constructor(
        private readonly database: DatabaseSync
    ) { }

    create(input: CreateBookingInput): Booking {
        const row = this.database.prepare(`
            INSERT INTO bookings (
                user_id,
                event_id,
                tickets,
                total_price_paise,
                booked_at,
                status
            )
            VALUES (?, ?, ?, ?, ?, 'confirmed')
            RETURNING *
        `).get(
            input.userId,
            input.eventId,
            input.tickets,
            input.totalPricePaise,
            input.bookedAt,
        ) as unknown as BookingRow;

        return this.mapRow(row);
    }

    findById(id: number): Booking | null {
        const row = this.database.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id) as BookingRow | undefined;

        return row ? this.mapRow(row) : null;
    }

    findByUserId(userId: number): Booking[] {
        const rows = this.database.prepare(`
            SELECT *
            FROM bookings
            WHERE user_id = ?
            ORDER BY booked_at DESC, id DESC
        `).all(userId) as unknown as BookingRow[];

        return rows.map(row => this.mapRow(row));
    }

    cancel(id: number): boolean {
        const result = this.database.prepare(`
            UPDATE bookings
            SET status = 'cancelled'
            WHERE id = ?
              AND status = 'confirmed'
        `).run(id);

        return Number(result.changes) === 1;
    }

    findDetailsByUserId(_userId: number): BookingDetails[] {
        throw new Error('Not implemented');
    }

    private mapRow(row: BookingRow): Booking {
        return {
            id: row.id,
            userId: row.user_id,
            eventId: row.event_id,
            tickets: row.tickets,
            totalPricePaise: row.total_price_paise,
            bookedAt: row.booked_at,
            status: row.status,
        };
    }
}

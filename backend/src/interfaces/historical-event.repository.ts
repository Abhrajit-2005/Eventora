import type { Event } from '../models/event.model.js';

export interface HistoricalEventRepository {
    findByIdIncludingDeleted(id: number): Event | null;

    restoreSeatsForCancellation(
        id: number,
        seats: number
    ): boolean;
}
import type {
    Event,
    CreateEventInput,
    UpdateEventInput,
    EventSearchFilters,
} from '../models/event.model.js';

export interface EventRepository {
    create(input: CreateEventInput): Event;

    findById(id: number): Event | null;

    findByCode(eventCode: string): Event | null;

    findUpcoming(now: string): Event[];

    search(
        filters: EventSearchFilters,
        now: string
    ): Event[];

    update(
        id: number,
        input: UpdateEventInput
    ): Event | null;

    softDelete(
        id: number,
        deletedAt: string
    ): boolean;

    increaseAvailableSeats(
        id: number,
        seats: number
    ): boolean;

    decreaseAvailableSeats(
        id: number,
        seats: number
    ): boolean;
}
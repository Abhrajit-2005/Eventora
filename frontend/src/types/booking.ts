import type { Event } from './event';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
    id: number;
    userId: number;
    eventId: number;
    tickets: number;
    totalPricePaise: number;
    bookedAt: string;
    status: BookingStatus;
}

export type BookingEvent = Pick<
    Event,
    | 'id'
    | 'eventCode'
    | 'name'
    | 'venue'
    | 'category'
    | 'eventDateTime'
    | 'deletedAt'
>;

export interface BookingDetails extends Booking {
    event: BookingEvent;
}

export interface CreateBookingInput {
    tickets: number;
}

export interface AddSeatsInput {
    seats: number;
}
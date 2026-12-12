import type { Event } from './event.model.js';

export type BookingEventDetails = Pick<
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
    event: BookingEventDetails;
}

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

export type CreateBookingInput = Omit<
    Booking,
    'id' | 'status'
>;
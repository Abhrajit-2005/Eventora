import type {
    Booking,
    CreateBookingInput,
} from '../models/booking.model.js';

export interface BookingRepository {
    create(input: CreateBookingInput): Booking;

    findById(id: number): Booking | null;

    findByUserId(userId: number): Booking[];

    cancel(id: number): boolean;
}